'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { HAND_STAGES, SOURCES } from '@/lib/domain/leads'
import { fromLocal } from '@/lib/domain/time'
import { ROLES } from '@/lib/domain/types'
import { staffAction } from './access'
import { dbFail, done, fail, type ActionState } from './result'
import { sendSoon } from './sender'
import { readPhone } from './site'
import { timeZoneOf } from './time'

const everyone = [...ROLES]
const saved = () => { revalidatePath('/', 'layout'); sendSoon(); return done('common.saved') }

const newLead = z.object({
  name: z.string().trim().min(1).max(120),
  phone: z.string().max(30),
  interest: z.string().regex(/^(area|plot):[0-9a-f-]{36}$/),
  source: z.enum(SOURCES).default('phone'),
  note: z.string().trim().max(1000).default(''),
})

type Registered = { lead: string; status: string } | { refused: ActionState }

async function register(given: unknown): Promise<Registered> {
  const refuse = async (state: Promise<ActionState>): Promise<Registered> => ({ refused: await state })
  const staff = await staffAction(everyone)
  if (!staff) return refuse(fail('error.not_allowed'))
  const input = newLead.safeParse(given)
  if (!input.success) return refuse(fail('error.bad_value'))
  const v = input.data
  const phone = await readPhone(v.phone)
  if (!phone) return refuse(fail('login.badPhone'))
  const [kind, id] = v.interest.split(':') as ['area' | 'plot', string]
  const { data, error } = await staff.db.rpc('register_lead', {
    p_tenant: staff.site.tenantId, p_phone: phone, p_name: v.name, p_source: v.source, p_note: v.note, ...(kind === 'area' ? { p_area: id } : { p_plot: id }),
  })
  if (error) return refuse(dbFail(error))
  const result = z.object({ status: z.enum(['registered', 'yours', 'exists', 'already_registered', 'limit']), lead: z.uuid().optional() }).parse(data)
  revalidatePath('/', 'layout')
  sendSoon()
  if (result.lead) return { lead: result.lead, status: result.status }
  return refuse(fail(result.status === 'limit' ? 'leads.limit' : 'leads.already'))
}

export async function registerLead(_: ActionState, form: FormData): Promise<ActionState> {
  const r = await register(Object.fromEntries(form))
  if ('refused' in r) return r.refused
  redirect(`/app/leads/${r.lead}${r.status === 'registered' ? '' : `?found=${r.status}`}`)
}

/** A lead that waited on a phone. The server's clock counts, not the phone's, so nobody can claim to have been first. */
export async function registerQueued(lead: unknown): Promise<{ ok: boolean; message?: string }> {
  const r = await register(lead)
  return 'refused' in r ? { ok: false, message: r.refused?.message } : { ok: true }
}

const leadId = (form: FormData) => z.uuid().safeParse(form.get('lead')).data

const update = z.object({ stage: z.enum([...HAND_STAGES, 'won']), follow_up: z.string(), note: z.string().trim().max(1000) })

export async function updateLead(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await staffAction(everyone)
  const lead = leadId(form)
  const input = update.safeParse(Object.fromEntries(form))
  if (!staff || !lead) return fail('error.not_allowed')
  if (!input.success) return fail('error.bad_value')
  const at = input.data.follow_up ? fromLocal(input.data.follow_up, await timeZoneOf(staff.site.tenantId)) : null
  if (input.data.follow_up && !at) return fail('error.bad_value')
  // An empty follow-up is null, which the generated type does not know is allowed.
  const { error } = await staff.db.rpc('update_lead', { p_tenant: staff.site.tenantId, p_lead: lead, p_stage: input.data.stage, p_follow_up: (at?.toISOString() ?? null) as string, p_note: input.data.note })
  return error ? dbFail(error) : saved()
}

/** The full number leaves the server only here, for one contact, and the database writes down who asked. */
/** From the board: the stage only. */
export async function moveLead(lead: string, stage: string): Promise<ActionState> {
  const staff = await staffAction(everyone)
  const input = z.object({ lead: z.uuid(), stage: z.enum(HAND_STAGES) }).safeParse({ lead, stage })
  if (!staff || !input.success) return fail('error.not_allowed')
  const { error } = await staff.db.rpc('move_lead', { p_tenant: staff.site.tenantId, p_lead: input.data.lead, p_stage: input.data.stage })
  return error ? dbFail(error) : saved()
}

export async function contactLead(lead: string, how: 'call' | 'whatsapp'): Promise<{ href: string } | { error: string }> {
  const staff = await staffAction(everyone)
  const input = z.object({ lead: z.uuid(), how: z.enum(['call', 'whatsapp']) }).safeParse({ lead, how })
  const refused = (await fail('error.not_allowed'))!.message!
  if (!staff || !input.success) return { error: refused }
  const { data, error } = await staff.db.rpc('reveal_phone', { p_tenant: staff.site.tenantId, p_lead: input.data.lead, p_reason: input.data.how })
  if (error) return { error: (await dbFail(error))?.message ?? refused }
  revalidatePath('/', 'layout')
  return { href: input.data.how === 'call' ? `tel:${data}` : `https://wa.me/${data.slice(1)}` }
}

export async function assignLead(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await staffAction(['owner', 'manager'])
  const lead = leadId(form)
  const input = z.object({ member: z.union([z.uuid(), z.literal('')]), reason: z.string().trim().max(300).default('') }).safeParse(Object.fromEntries(form))
  if (!staff || !lead) return fail('error.not_allowed')
  if (!input.success) return fail('error.bad_value')
  const { error } = await staff.db.rpc('assign_lead', { p_tenant: staff.site.tenantId, p_lead: lead, p_member: (input.data.member || null) as string, p_reason: input.data.reason })
  return error ? dbFail(error) : saved()
}

export async function extendClaim(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await staffAction(['owner'])
  const lead = leadId(form)
  const days = z.coerce.number().int().min(1).max(365).safeParse(form.get('days'))
  if (!staff || !lead) return fail('error.not_allowed')
  if (!days.success) return fail('error.bad_value')
  const { error } = await staff.db.rpc('extend_claim', { p_tenant: staff.site.tenantId, p_lead: lead, p_days: days.data })
  return error ? dbFail(error) : saved()
}

const reason = z.string().trim().min(3).max(500)

export async function openDispute(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await staffAction(['owner', 'manager'])
  const lead = leadId(form)
  const why = reason.safeParse(form.get('reason'))
  if (!staff || !lead) return fail('error.not_allowed')
  if (!why.success) return fail('error.reason_needed')
  const { error } = await staff.db.rpc('open_dispute', { p_tenant: staff.site.tenantId, p_lead: lead, p_reason: why.data })
  return error ? dbFail(error) : saved()
}

export async function resolveDispute(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await staffAction(['owner'])
  const id = z.uuid().safeParse(form.get('dispute'))
  const how = reason.safeParse(form.get('resolution'))
  if (!staff || !id.success) return fail('error.not_allowed')
  if (!how.success) return fail('error.reason_needed')
  const { error } = await staff.db.rpc('resolve_dispute', { p_tenant: staff.site.tenantId, p_dispute: id.data, p_resolution: how.data })
  return error ? dbFail(error) : saved()
}

export async function linkLeads(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await staffAction(['owner'])
  const lead = leadId(form)
  if (!staff || !lead) return fail('error.not_allowed')
  const phone = await readPhone(String(form.get('phone') ?? ''))
  if (!phone) return fail('login.badPhone')
  const why = reason.safeParse(form.get('reason'))
  if (!why.success) return fail('error.reason_needed')
  const { error } = await staff.db.rpc('link_leads', { p_tenant: staff.site.tenantId, p_lead: lead, p_other_phone: phone, p_reason: why.data })
  return error ? dbFail(error) : saved()
}

export async function readAlert(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await staffAction(everyone)
  const id = z.uuid().safeParse(form.get('alert'))
  if (!staff || !id.success) return fail('error.not_allowed')
  const { error } = await staff.db.rpc('read_alert', { p_tenant: staff.site.tenantId, p_alert: id.data })
  if (error) return dbFail(error)
  revalidatePath('/', 'layout')
  return done()
}
