'use server'
import { randomUUID } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { round } from '@/lib/domain/area'
import { parseLatLng } from '@/lib/domain/leads'
import { rupeesToPaise } from '@/lib/domain/money'
import { FACINGS, LAND_USES, PAPER_KINDS } from '@/lib/domain/types'
import { parseVideoLink } from '@/lib/domain/video'
import { staffAction, type Staff } from './access'
import { cleanDocument, cleanPhoto } from './images'
import { dbFail, done, fail, type ActionState } from './result'
import { readPhone } from './site'

const FT = 0.3048
const MAX_PHOTOS = 12
const optionalFeet = z.preprocess((v) => (v === '' || v === null ? undefined : v), z.coerce.number().positive().max(10_000).optional()).transform((v) => (v === undefined ? null : round(v * FT, 2)))
const orNull = (v: unknown) => v || null

const factsSchema = z.object({
  rate: z.coerce.number().positive().max(100_000_000),
  road: optionalFeet,
  front: optionalFeet,
  depth: optionalFeet,
  facing: z.preprocess(orNull, z.enum(FACINGS).nullable()),
  description: z.string().trim().max(4000).default(''),
})
const landSchema = z.object({ area: z.uuid(), size: z.coerce.number().positive().max(10_000_000), unit: z.uuid() })

const facts = (v: z.infer<typeof factsSchema>) => ({ rate_paise: rupeesToPaise(v.rate), road_width_m: v.road, front_m: v.front, depth_m: v.depth, facing: v.facing, description: v.description })
const land = (v: z.infer<typeof landSchema>) => ({ location_id: v.area, size_entered: v.size, size_unit_id: v.unit })

/** The plot must belong to this tenant. RLS says so too; this turns "nothing changed" into a clear answer. */
async function plotFor(form: FormData): Promise<{ staff: Staff; id: string; status: string } | null> {
  const staff = await staffAction(['owner', 'manager'])
  const id = z.uuid().safeParse(form.get('plot'))
  if (!staff || !id.success) return null
  const { data } = await staff.db.from('plots').select('id, status').eq('tenant_id', staff.site.tenantId).eq('id', id.data).maybeSingle()
  return data && { staff, id: data.id, status: data.status }
}

const saved = () => { revalidatePath('/', 'layout'); return done('common.saved') }

/** Size, price and code are worked out by the database. */
export async function createDraftPlot(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await staffAction(['owner', 'manager'])
  if (!staff) return fail('error.not_allowed')
  const input = factsSchema.and(landSchema).safeParse(Object.fromEntries(form))
  if (!input.success) return fail('error.bad_value')
  // The generated type asks for the computed columns; the database refuses them from a client.
  const { data, error } = await staff.db.from('plots').insert({ tenant_id: staff.site.tenantId, ...land(input.data), ...facts(input.data) } as never).select('id').single()
  if (error) return dbFail(error)
  redirect(`/app/plots/${data.id}`)
}

export async function updatePlot(_: ActionState, form: FormData): Promise<ActionState> {
  const plot = await plotFor(form)
  if (!plot) return fail('error.not_allowed')
  const raw = Object.fromEntries(form)
  const input = factsSchema.safeParse(raw)
  // Area and size are locked once the papers behind them are live, so the form leaves them out.
  const where = plot.status === 'draft' ? landSchema.safeParse(raw) : null
  if (!input.success || (where && !where.success)) return fail('error.bad_value')
  const { error } = await plot.staff.db.from('plots').update({ ...(where?.data && land(where.data)), ...facts(input.data) }).eq('tenant_id', plot.staff.site.tenantId).eq('id', plot.id)
  if (error) return dbFail(error)
  redirect(`/app/plots/${plot.id}`)
}

const legalSchema = z.object({
  land_use: z.preprocess(orNull, z.enum(LAND_USES).nullable()),
  municipal: z.enum(['', 'inside', 'outside']),
  rera: z.string().trim().max(100),
  no_rera: z.string().trim().max(300),
})

export async function savePlotLegal(_: ActionState, form: FormData): Promise<ActionState> {
  const plot = await plotFor(form)
  const input = legalSchema.safeParse(Object.fromEntries(form))
  if (!plot) return fail('error.not_allowed')
  if (!input.success) return fail('error.bad_value')
  const v = input.data
  const { error } = await plot.staff.db.from('plots').update({
    land_use: v.land_use, inside_municipal: v.municipal === '' ? null : v.municipal === 'inside', rera_project_number: v.rera || null, rera_not_needed_reason: v.no_rera || null,
  }).eq('tenant_id', plot.staff.site.tenantId).eq('id', plot.id)
  return error ? dbFail(error) : saved()
}

export async function savePlotLocation(_: ActionState, form: FormData): Promise<ActionState> {
  const plot = await plotFor(form)
  if (!plot) return fail('error.not_allowed')
  const point = parseLatLng(String(form.get('point') ?? ''))
  if (!point) return fail('plots.badPoint')
  const { error } = await plot.staff.db.from('plot_locations').upsert({ plot_id: plot.id, tenant_id: plot.staff.site.tenantId, ...point })
  return error ? dbFail(error) : saved()
}

export async function savePlotSeller(_: ActionState, form: FormData): Promise<ActionState> {
  const plot = await plotFor(form)
  const input = z.object({ name: z.string().trim().max(120), phone: z.string().trim().max(30), signed: z.literal('on').optional() }).safeParse(Object.fromEntries(form))
  if (!plot) return fail('error.not_allowed')
  if (!input.success) return fail('error.bad_value')
  const phone = input.data.phone ? await readPhone(input.data.phone) : null
  if (input.data.phone && !phone) return fail('login.badPhone')
  const { error } = await plot.staff.db.from('plot_private').upsert({ plot_id: plot.id, tenant_id: plot.staff.site.tenantId, seller_name: input.data.name || null, seller_phone: phone, seller_agreement_signed: input.data.signed === 'on' })
  return error ? dbFail(error) : saved()
}

export async function addPlotPhotos(_: ActionState, form: FormData): Promise<ActionState> {
  const plot = await plotFor(form)
  if (!plot) return fail('error.not_allowed')
  const { db, site } = plot.staff
  const files = form.getAll('photos').filter((f): f is File => f instanceof File && f.size > 0)
  if (files.length === 0) return fail('plots.choosePhoto')
  const { data: existing, error: readError } = await db.from('plot_media').select('sort_order').eq('tenant_id', site.tenantId).eq('plot_id', plot.id).order('sort_order', { ascending: false })
  if (readError) return dbFail(readError)
  if (existing.length + files.length > MAX_PHOTOS) return fail('plots.tooManyPhotos', { n: MAX_PHOTOS })
  // Read them all first, so one bad file does not leave half an upload.
  const photos = await Promise.all(files.map(cleanPhoto))
  if (photos.some((p) => p === null)) return fail('plots.badPhoto')
  let order = (existing[0]?.sort_order ?? -1) + 1
  for (const body of photos) {
    const path = `${site.tenantId}/${plot.id}/${randomUUID()}.webp`
    const { error: uploadError } = await db.storage.from('plot-media').upload(path, body!, { contentType: 'image/webp' })
    if (uploadError) { console.error('Photo upload failed', uploadError.message); return fail('error.unexpected') }
    const { error } = await db.from('plot_media').insert({ tenant_id: site.tenantId, plot_id: plot.id, kind: 'photo', path, sort_order: order++ })
    if (error) { await db.storage.from('plot-media').remove([path]); return dbFail(error) }
  }
  return saved()
}

export async function addPlotVideo(_: ActionState, form: FormData): Promise<ActionState> {
  const plot = await plotFor(form)
  if (!plot) return fail('error.not_allowed')
  const video = parseVideoLink(String(form.get('link') ?? '').slice(0, 2000))
  if (!video) return fail('plots.badVideo')
  const { error } = await plot.staff.db.from('plot_videos').insert({ tenant_id: plot.staff.site.tenantId, plot_id: plot.id, ...video })
  if (error?.code === '23505') return fail('plots.sameVideo')
  return error ? dbFail(error) : saved()
}

export async function removePlotVideo(_: ActionState, form: FormData): Promise<ActionState> {
  const plot = await plotFor(form)
  const video = z.uuid().safeParse(form.get('video'))
  if (!plot || !video.success) return fail('error.not_allowed')
  const { error } = await plot.staff.db.from('plot_videos').delete().eq('tenant_id', plot.staff.site.tenantId).eq('plot_id', plot.id).eq('id', video.data)
  return error ? dbFail(error) : saved()
}

export async function removePlotPhoto(_: ActionState, form: FormData): Promise<ActionState> {
  const plot = await plotFor(form)
  const photo = z.uuid().safeParse(form.get('photo'))
  if (!plot || !photo.success) return fail('error.not_allowed')
  const { db, site } = plot.staff
  const { data, error } = await db.from('plot_media').delete().eq('tenant_id', site.tenantId).eq('plot_id', plot.id).eq('id', photo.data).select('path').maybeSingle()
  if (error) return dbFail(error)
  if (data) await db.storage.from('plot-media').remove([data.path])
  return saved()
}

const checkSchema = z.object({ kind: z.enum(PAPER_KINDS), reference: z.string().trim().max(200), checked_on: z.iso.date() })

export async function recordCheck(_: ActionState, form: FormData): Promise<ActionState> {
  const plot = await plotFor(form)
  const input = checkSchema.safeParse(Object.fromEntries(form))
  if (!plot || plot.staff.membership.role !== 'owner') return fail('error.not_allowed')
  if (!input.success) return fail('error.bad_value')
  const { db, site } = plot.staff
  const { kind, reference, checked_on } = input.data
  const file = form.get('document')
  let path: string | undefined
  if (file instanceof File && file.size > 0) {
    const document = await cleanDocument(file)
    if (!document) return fail('plots.badDocument')
    path = `${site.tenantId}/${plot.id}/${kind}-${randomUUID()}.${document.ext}`
    const { error } = await db.storage.from('plot-documents').upload(path, document.body, { contentType: document.type })
    if (error) { console.error('Document upload failed', error.message); return fail('error.unexpected') }
  }
  // Null is allowed: it keeps the document already on file. The generated type does not know that.
  const { error } = await db.rpc('record_plot_check', { p_tenant: site.tenantId, p_plot: plot.id, p_kind: kind, p_reference: reference, p_document: (path ?? null) as string, p_checked_on: checked_on })
  return error ? dbFail(error) : saved()
}

export async function publishPlot(_: ActionState, form: FormData): Promise<ActionState> {
  const plot = await plotFor(form)
  if (!plot) return fail('error.not_allowed')
  const { error } = await plot.staff.db.rpc('publish_plot', { p_tenant: plot.staff.site.tenantId, p_plot: plot.id, p_other_land: form.get('other_land') === 'yes' })
  return error ? dbFail(error) : saved()
}

export async function renewListing(_: ActionState, form: FormData): Promise<ActionState> {
  const plot = await plotFor(form)
  if (!plot) return fail('error.not_allowed')
  const { error } = await plot.staff.db.rpc('renew_listing', { p_tenant: plot.staff.site.tenantId, p_plot: plot.id })
  return error ? dbFail(error) : saved()
}

export async function setPlotStatus(_: ActionState, form: FormData): Promise<ActionState> {
  const plot = await plotFor(form)
  const status = z.enum(['paused', 'draft', 'archived']).safeParse(form.get('status'))
  if (!plot || !status.success) return fail('error.not_allowed')
  const { error } = await plot.staff.db.rpc('set_plot_status', { p_tenant: plot.staff.site.tenantId, p_plot: plot.id, p_status: status.data })
  return error ? dbFail(error) : saved()
}
