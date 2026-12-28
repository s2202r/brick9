'use server'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { percentToBps } from '@/lib/domain/visits'
import { staffAction } from './access'
import { dbFail, done, fail, type ActionState } from './result'

const saved = () => { revalidatePath('/', 'layout'); return done('common.saved') }
const percent = z.coerce.number().min(0).max(100)

const slotSchema = z.object({ from: z.string().regex(/^\d{2}:\d{2}$/), to: z.string().regex(/^\d{2}:\d{2}$/), capacity: z.coerce.number().int().min(1).max(100) }).refine((v) => v.to > v.from)

export async function saveSlot(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await staffAction(['owner', 'manager'])
  if (!staff) return fail('error.not_allowed')
  const input = slotSchema.safeParse(Object.fromEntries(form))
  if (!input.success) return fail('slots.bad')
  const id = z.uuid().safeParse(form.get('id'))
  const row = { starts_at: input.data.from, ends_at: input.data.to, capacity: input.data.capacity }
  const { error } = id.success
    ? await staff.db.from('visit_slots').update({ ...row, is_active: form.get('active') === 'on' }).eq('tenant_id', staff.site.tenantId).eq('id', id.data)
    : await staff.db.from('visit_slots').insert({ tenant_id: staff.site.tenantId, ...row })
  return error ? dbFail(error) : saved()
}

// A part of one month's rent: 100 is a whole month.
const monthPart = z.coerce.number().min(0).max(300)
const ratesSchema = z.object({
  buyer: percent, seller: percent, own: percent, company: z.preprocess((v) => (v === '' ? null : v), percent.nullable()), rent_buyer: monthPart, rent_seller: monthPart,
  claim_days: z.coerce.number().int().min(1).max(365), max_leads: z.coerce.number().int().min(1).max(500),
})

export async function saveRates(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await staffAction(['owner'])
  if (!staff) return fail('error.not_allowed')
  const input = ratesSchema.safeParse(Object.fromEntries(form))
  if (!input.success) return fail('error.bad_value')
  const v = input.data
  const rates = await staff.db.from('tenant_rates').update({
    buyer_brokerage_bps: percentToBps(v.buyer), seller_brokerage_bps: percentToBps(v.seller), agent_share_own_bps: percentToBps(v.own), agent_share_company_bps: v.company === null ? null : percentToBps(v.company),
    rent_buyer_bps: percentToBps(v.rent_buyer), rent_seller_bps: percentToBps(v.rent_seller),
  }).eq('tenant_id', staff.site.tenantId)
  if (rates.error) return dbFail(rates.error)
  const { error } = await staff.db.from('tenant_settings').update({ lead_claim_days: v.claim_days, max_leads_per_agent_day: v.max_leads }).eq('tenant_id', staff.site.tenantId)
  return error ? dbFail(error) : saved()
}
