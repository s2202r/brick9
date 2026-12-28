'use server'
import { randomUUID } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { round } from '@/lib/domain/area'
import { parseLatLng } from '@/lib/domain/leads'
import { rupeesToPaise } from '@/lib/domain/money'
import { traits } from '@/lib/domain/property'
import { FACINGS, FURNISHINGS, LAND_USES, PAPER_KINDS, PROJECT_STAGES, PROPERTY_TYPES, UNIT_TYPES, type PropertyType, type Role } from '@/lib/domain/types'
import { parseVideoLink } from '@/lib/domain/video'
import { staffAction, type Staff } from './access'
import { cleanDocument, cleanPhoto } from './images'
import { dbFail, done, fail, type ActionState } from './result'
import { readPhone } from './site'

const FT = 0.3048
const MAX_PHOTOS = 12
const optionalFeet = z.preprocess((v) => (v === '' || v === null ? undefined : v), z.coerce.number().positive().max(10_000).optional()).transform((v) => (v === undefined ? null : round(v * FT, 2)))
const orNull = (v: unknown) => v || null

const empty = (v: unknown) => (v === '' || v === null || v === undefined ? null : v)
const optional = <T extends z.ZodType>(schema: T) => z.preprocess(empty, schema.nullable())
const count = (max: number, min = 1) => optional(z.coerce.number().int().min(min).max(max))
const rupees = optional(z.coerce.number().positive().max(1_000_000_000_000))
const day = optional(z.iso.date())
const words = optional(z.string().trim().max(120))

const factsSchema = z.object({
  rate: optional(z.coerce.number().positive().max(100_000_000)),
  price: rupees, price_to: rupees,
  bedrooms: count(50), bathrooms: count(50), floor_no: count(200, -5), floors: count(200), parking: count(1000), furnishing: optional(z.enum(FURNISHINGS)),
  built: optional(z.coerce.number().positive().max(10_000_000)),
  name: words, developer: words, stage: optional(z.enum(PROJECT_STAGES)), unit_count: count(100_000), launch_on: day, possession_on: day,
  project: optional(z.uuid()),
  offer: z.enum(['sale', 'rent']).default('sale'), deposit: optional(z.coerce.number().min(0).max(1_000_000_000_000)), maintenance: optional(z.coerce.number().min(0).max(1_000_000_000_000)), min_months: count(120),
  road: optionalFeet,
  front: optionalFeet,
  depth: optionalFeet,
  facing: z.preprocess(orNull, z.enum(FACINGS).nullable()),
  description: z.string().trim().max(4000).default(''),
})
const landSchema = z.object({ area: z.uuid(), size: z.coerce.number().positive().max(10_000_000), unit: z.uuid() })

const paise = (v: number | null) => (v === null ? null : rupeesToPaise(v))
const rents = (v: z.infer<typeof factsSchema>, type: PropertyType) => v.offer === 'rent' && !traits(type).project
/** Facts that do not belong to this kind of property are dropped by the database too. */
const facts = (v: z.infer<typeof factsSchema>, type: PropertyType, form: FormData) => ({
  for_rent: rents(v, type), deposit_paise: paise(v.deposit), maintenance_paise: paise(v.maintenance), min_months: v.min_months,
  ...(traits(type).byRate && !rents(v, type) ? { rate_paise: paise(v.rate) } : { asking_paise: paise(v.price) }),
  price_to_paise: paise(v.price_to), bedrooms: v.bedrooms, bathrooms: v.bathrooms, floor_no: v.floor_no, floors: v.floors, parking: v.parking, furnishing: v.furnishing,
  built_sqm: v.built === null ? null : round(v.built * FT * FT, 2),
  name: v.name, developer: v.developer, stage: v.stage, unit_types: z.array(z.enum(UNIT_TYPES)).catch([]).parse(form.getAll('unit_types')), unit_count: v.unit_count, launch_on: v.launch_on, possession_on: v.possession_on, project_id: v.project,
  road_width_m: v.road, front_m: v.front, depth_m: v.depth, facing: v.facing, description: v.description,
})
/** What the database would refuse with a code nobody understands. */
const incomplete = (v: z.infer<typeof factsSchema>, type: PropertyType) => (traits(type).project ? (!v.name || !v.stage ? 'plots.nameNeeded' as const : v.price_to !== null && (v.price === null || v.price_to < v.price) ? 'plots.priceOrder' as const : null) : (traits(type).byRate ? v.rate : v.price) === null ? 'error.price_needed' as const : null)
const land = (v: z.infer<typeof landSchema>) => ({ location_id: v.area, size_entered: v.size, size_unit_id: v.unit })

/** The plot must belong to this tenant. RLS says so too; this turns "nothing changed" into a clear answer. */
async function plotFor(form: FormData, roles: Role[] = ['owner', 'manager']): Promise<{ staff: Staff; id: string; status: string; type: PropertyType } | null> {
  const staff = await staffAction(roles)
  const id = z.uuid().safeParse(form.get('plot'))
  if (!staff || !id.success) return null
  const { data } = await staff.db.from('plots').select('id, status, property_type, created_by').eq('tenant_id', staff.site.tenantId).eq('id', id.data).maybeSingle()
  // An agent prepares only the drafts they made.
  if (!data || (staff.membership.role === 'agent' && (data.status !== 'draft' || data.created_by !== staff.userId))) return null
  return { staff, id: data.id, status: data.status, type: data.property_type }
}
const EVERYONE: Role[] = ['owner', 'manager', 'agent']

const saved = () => { revalidatePath('/', 'layout'); return done('common.saved') }

/** Size, price and code are worked out by the database. */
export async function createDraftPlot(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await staffAction(EVERYONE)
  if (!staff) return fail('error.not_allowed')
  const input = factsSchema.and(landSchema).safeParse(Object.fromEntries(form))
  const type = z.enum(PROPERTY_TYPES).safeParse(form.get('type') ?? 'plot')
  if (!input.success || !type.success) return fail('error.bad_value')
  const missing = incomplete(input.data, type.data)
  if (missing) return fail(missing)
  // The generated type asks for the computed columns; the database refuses them from a client.
  const { data, error } = await staff.db.from('plots').insert({ tenant_id: staff.site.tenantId, property_type: type.data, ...land(input.data), ...facts(input.data, type.data, form) } as never).select('id').single()
  if (error) return dbFail(error)
  redirect(`/app/plots/${data.id}`)
}

export async function updatePlot(_: ActionState, form: FormData): Promise<ActionState> {
  const plot = await plotFor(form, EVERYONE)
  if (!plot) return fail('error.not_allowed')
  const raw = Object.fromEntries(form)
  const input = factsSchema.safeParse(raw)
  // Area and size are locked once the papers behind them are live, so the form leaves them out.
  const where = plot.status === 'draft' ? landSchema.safeParse(raw) : null
  const type = plot.status === 'draft' ? z.enum(PROPERTY_TYPES).catch(plot.type).parse(form.get('type')) : plot.type
  if (!input.success || (where && !where.success)) return fail('error.bad_value')
  const missing = incomplete(input.data, type)
  if (missing) return fail(missing)
  const { error } = await plot.staff.db.from('plots').update({ ...(where?.data && { property_type: type, ...land(where.data) }), ...facts(input.data, type, form) }).eq('tenant_id', plot.staff.site.tenantId).eq('id', plot.id)
  if (error) return dbFail(error)
  revalidatePath('/', 'layout')
  redirect(`/app/plots/${plot.id}`)
}

const legalSchema = z.object({
  land_use: z.preprocess(orNull, z.enum(LAND_USES).nullable()),
  // A property to rent is asked for its land use only.
  municipal: z.enum(['', 'inside', 'outside']).default(''),
  rera: z.string().trim().max(100).default(''),
  no_rera: z.string().trim().max(300).default(''),
})

export async function savePlotLegal(_: ActionState, form: FormData): Promise<ActionState> {
  const plot = await plotFor(form, EVERYONE)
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
  const plot = await plotFor(form, EVERYONE)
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
  const plot = await plotFor(form, EVERYONE)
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
  const plot = await plotFor(form, EVERYONE)
  if (!plot) return fail('error.not_allowed')
  const video = parseVideoLink(String(form.get('link') ?? '').slice(0, 2000))
  if (!video) return fail('plots.badVideo')
  const { error } = await plot.staff.db.from('plot_videos').insert({ tenant_id: plot.staff.site.tenantId, plot_id: plot.id, ...video })
  if (error?.code === '23505') return fail('plots.sameVideo')
  return error ? dbFail(error) : saved()
}

export async function removePlotVideo(_: ActionState, form: FormData): Promise<ActionState> {
  const plot = await plotFor(form, EVERYONE)
  const video = z.uuid().safeParse(form.get('video'))
  if (!plot || !video.success) return fail('error.not_allowed')
  const { error } = await plot.staff.db.from('plot_videos').delete().eq('tenant_id', plot.staff.site.tenantId).eq('plot_id', plot.id).eq('id', video.data)
  return error ? dbFail(error) : saved()
}

export async function removePlotPhoto(_: ActionState, form: FormData): Promise<ActionState> {
  const plot = await plotFor(form, EVERYONE)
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

/** The owner goes on without a paper. The public page says that it was not checked. */
export async function skipPaper(_: ActionState, form: FormData): Promise<ActionState> {
  const plot = await plotFor(form)
  const kind = z.enum(PAPER_KINDS).safeParse(form.get('kind'))
  if (!plot || plot.staff.membership.role !== 'owner' || !kind.success) return fail('error.not_allowed')
  const { error } = await plot.staff.db.rpc('skip_plot_paper', { p_tenant: plot.staff.site.tenantId, p_plot: plot.id, p_kind: kind.data })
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
