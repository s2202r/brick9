'use server'
import { createHash, randomBytes } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { ROLES } from '@/lib/domain/types'
import { getT } from '@/lib/server/lang'
import { staffAction } from './access'
import { markDevice } from './device'
import { dbFail, done, fail, type ActionState } from './result'
import { sendSoon } from './sender'

const everyone = [...ROLES]
/** Shows the change everywhere, and sends any message it caused. */
const refresh = () => { revalidatePath('/', 'layout'); sendSoon() }

async function visitFor(form: FormData) {
  const staff = await staffAction(everyone)
  const id = z.uuid().safeParse(form.get('visit'))
  return staff && id.success ? { staff, args: { p_tenant: staff.site.tenantId, p_visit: id.data } } : null
}

const booking = z.object({ date: z.iso.date(), slot: z.uuid(), mode: z.enum(['on_site', 'video']).default('on_site'), plots: z.array(z.uuid()).min(1).max(3) })

/** Books a new visit for a lead, or moves an existing one when the form carries its id. */
export async function saveVisit(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await staffAction(everyone)
  if (!staff) return fail('error.not_allowed')
  const plots = form.getAll('plots')
  if (plots.length === 0) return fail('error.choose_1_to_3_plots')
  const input = booking.safeParse({ ...Object.fromEntries(form), plots })
  if (!input.success) return fail('error.bad_value')
  const v = input.data
  const p_tenant = staff.site.tenantId
  const visit = z.uuid().safeParse(form.get('visit'))
  if (visit.success) {
    const { error } = await staff.db.rpc('reschedule_visit', { p_tenant, p_visit: visit.data, p_date: v.date, p_slot: v.slot, p_plots: v.plots })
    if (error) return dbFail(error)
    refresh()
    redirect(`/app/visits/${visit.data}`)
  }
  const lead = z.uuid().safeParse(form.get('lead'))
  if (!lead.success) return fail('error.bad_value')
  const { data, error } = await staff.db.rpc('create_visit', { p_tenant, p_lead: lead.data, p_date: v.date, p_slot: v.slot, p_mode: v.mode, p_plots: v.plots })
  if (error) return dbFail(error)
  refresh()
  redirect(`/app/visits/${data}`)
}

export async function issueVisitLink(_: ActionState, form: FormData): Promise<ActionState> {
  const t = await getT()
  const visit = await visitFor(form)
  if (!visit) return fail('error.not_allowed')
  const { staff, args } = visit
  const token = randomBytes(32).toString('base64url')
  const { error } = await staff.db.rpc('issue_visit_link', { ...args, p_token_hash: createHash('sha256').update(token).digest('hex'), p_device: await markDevice() })
  if (error) return dbFail(error)
  const { data: row } = await staff.db.from('visits').select('lead_id, leads(name)').eq('tenant_id', args.p_tenant).eq('id', args.p_visit).single()
  const { data: phone } = row ? await staff.db.rpc('reveal_phone', { p_tenant: args.p_tenant, p_lead: row.lead_id, p_reason: 'visit_link' }) : { data: null }
  const h = await headers()
  const link = `${h.get('x-forwarded-proto') ?? 'http'}://${h.get('host')}/v/${token}`
  refresh()
  // Shown once; only its hash is stored.
  const text = encodeURIComponent(t('visits.linkMessage', { name: row?.leads?.name ?? '', tenant: staff.site.name, link }))
  return done('visits.linkReady', { link, whatsapp: `https://wa.me/${phone ? phone.slice(1) : ''}?text=${text}` })
}

/** Asks the buyer to confirm, by WhatsApp from the broker's own number. */
export async function sendVisitLink(_: ActionState, form: FormData): Promise<ActionState> {
  const visit = await visitFor(form)
  if (!visit) return fail('error.not_allowed')
  const { data, error } = await visit.staff.db.rpc('send_visit_link', { ...visit.args, p_device: await markDevice() })
  if (error) return dbFail(error)
  refresh()
  return data === 'queued' ? done('messages.onItsWay') : fail(data === 'already' ? 'messages.already' : data === 'stopped' ? 'messages.buyerStopped' : 'messages.off')
}

export async function startVisit(_: ActionState, form: FormData): Promise<ActionState> {
  const visit = await visitFor(form)
  if (!visit) return fail('error.not_allowed')
  const { error } = await visit.staff.db.rpc('start_visit', visit.args)
  if (error) return dbFail(error)
  refresh()
  return done()
}

export async function completeVisit(_: ActionState, form: FormData): Promise<ActionState> {
  const visit = await visitFor(form)
  if (!visit) return fail('error.not_allowed')
  const { error } = await visit.staff.db.rpc('complete_visit', visit.args)
  if (error) return dbFail(error)
  refresh()
  return done()
}

export async function closeVisit(_: ActionState, form: FormData): Promise<ActionState> {
  const visit = await visitFor(form)
  const input = z.object({ status: z.enum(['cancelled', 'no_show']), reason: z.string().trim().min(3).max(300) }).safeParse(Object.fromEntries(form))
  if (!visit) return fail('error.not_allowed')
  if (!input.success) return fail('error.reason_needed')
  const { error } = await visit.staff.db.rpc('close_visit', { ...visit.args, p_status: input.data.status, p_reason: input.data.reason })
  if (error) return dbFail(error)
  refresh()
  return done()
}

const point = z.object({ visit: z.uuid(), lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180), accuracy: z.number().min(0).max(100_000) })

/** The phone reports where it is; the database measures the distance and decides. */
export async function checkIn(input: z.infer<typeof point> & { plot: string }): Promise<{ ok: boolean; message: string }> {
  const t = await getT()
  const staff = await staffAction(everyone)
  const v = point.extend({ plot: z.uuid() }).safeParse(input)
  if (!staff || !v.success) return { ok: false, message: t('error.not_allowed') }
  const { data, error } = await staff.db.rpc('check_in', { p_tenant: staff.site.tenantId, p_visit: v.data.visit, p_plot: v.data.plot, p_lat: v.data.lat, p_lng: v.data.lng, p_accuracy: v.data.accuracy })
  if (error) return { ok: false, message: (await dbFail(error))?.message ?? '' }
  const r = z.object({ ok: z.boolean(), why: z.enum(['too_far', 'weak_gps', 'no_plot_point']).optional(), distance: z.number().optional(), accuracy: z.number().optional() }).parse(data)
  if (r.ok) refresh()
  return { ok: r.ok, message: r.ok ? t('visits.checkedIn', { n: r.distance ?? 0 }) : t(`visits.why.${r.why!}`, { distance: r.distance ?? 0, accuracy: r.accuracy ?? 0 }) }
}

export async function savePoint(input: z.infer<typeof point>): Promise<boolean> {
  const staff = await staffAction(everyone)
  const v = point.safeParse(input)
  if (!staff || !v.success) return false
  const { error } = await staff.db.rpc('save_live_point', { p_tenant: staff.site.tenantId, p_visit: v.data.visit, p_lat: v.data.lat, p_lng: v.data.lng, p_accuracy: v.data.accuracy })
  return !error
}

export async function overrideCheckIn(_: ActionState, form: FormData): Promise<ActionState> {
  const visit = await visitFor(form)
  const input = z.object({ plot: z.uuid(), reason: z.string().trim().min(3).max(300) }).safeParse(Object.fromEntries(form))
  if (!visit) return fail('error.not_allowed')
  if (!input.success) return fail('error.reason_needed')
  const { error } = await visit.staff.db.rpc('override_check_in', { ...visit.args, p_plot: input.data.plot, p_reason: input.data.reason })
  if (error) return dbFail(error)
  refresh()
  return done()
}
