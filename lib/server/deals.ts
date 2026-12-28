'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { rupeesToPaise } from '@/lib/domain/money'
import { percentToBps } from '@/lib/domain/visits'
import { staffAction } from './access'
import { dbFail, done, fail, type ActionState } from './result'
import { sendSoon } from './sender'

const saved = () => { revalidatePath('/', 'layout'); sendSoon(); return done('common.saved') }
const rupees = z.coerce.number().positive().max(100_000_000_000)
const percent = z.coerce.number().min(0).max(100)

const newDeal = z.object({ lead: z.uuid(), plot: z.uuid(), price: rupees, agent: z.union([z.uuid(), z.literal('')]).default(''), reason: z.string().trim().max(300).default('') })

export async function createDeal(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await staffAction(['owner', 'manager'])
  if (!staff) return fail('error.not_allowed')
  const input = newDeal.safeParse(Object.fromEntries(form))
  if (!input.success) return fail('error.bad_value')
  const v = input.data
  const { data, error } = await staff.db.rpc('create_deal', {
    p_tenant: staff.site.tenantId, p_lead: v.lead, p_plot: v.plot, p_price_paise: rupeesToPaise(v.price), p_reason: v.reason, ...(v.agent && { p_agent: v.agent }),
  })
  if (error) return dbFail(error)
  revalidatePath('/', 'layout')
  redirect(`/app/deals/${data}`)
}

async function ownerDeal(form: FormData) {
  const staff = await staffAction(['owner'])
  const id = z.uuid().safeParse(form.get('deal'))
  return staff && id.success ? { db: staff.db, args: { p_tenant: staff.site.tenantId, p_deal: id.data } } : null
}

export async function recordReceipt(_: ActionState, form: FormData): Promise<ActionState> {
  const deal = await ownerDeal(form)
  const input = z.object({ side: z.enum(['buyer', 'seller']), amount: rupees, received_on: z.iso.date(), correction: z.literal('on').optional() }).safeParse(Object.fromEntries(form))
  if (!deal) return fail('error.not_allowed')
  if (!input.success) return fail('error.bad_value')
  const paise = rupeesToPaise(input.data.amount)
  const { error } = await deal.db.rpc('record_receipt', { ...deal.args, p_side: input.data.side, p_amount_paise: input.data.correction ? -paise : paise, p_received_on: input.data.received_on })
  return error ? dbFail(error) : saved()
}

export async function setDealShare(_: ActionState, form: FormData): Promise<ActionState> {
  const deal = await ownerDeal(form)
  const share = percent.safeParse(form.get('share') || undefined)
  if (!deal) return fail('error.not_allowed')
  if (!share.success) return fail('error.bad_value')
  const { error } = await deal.db.rpc('set_deal_share', { ...deal.args, p_share_bps: percentToBps(share.data) })
  return error ? dbFail(error) : saved()
}

export async function cancelDeal(_: ActionState, form: FormData): Promise<ActionState> {
  const deal = await ownerDeal(form)
  const reason = z.string().trim().min(3).max(300).safeParse(form.get('reason'))
  if (!deal) return fail('error.not_allowed')
  if (!reason.success) return fail('error.reason_needed')
  const { error } = await deal.db.rpc('cancel_deal', { ...deal.args, p_reason: reason.data })
  return error ? dbFail(error) : saved()
}

/** A rented property is free again. It goes back to "paused", ready to be put online. */
export async function endTenancy(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await staffAction(['owner', 'manager'])
  const id = z.uuid().safeParse(form.get('deal'))
  if (!staff || !id.success) return fail('error.not_allowed')
  const { error } = await staff.db.rpc('end_tenancy', { p_tenant: staff.site.tenantId, p_deal: id.data })
  return error ? dbFail(error) : saved()
}

export async function payCommission(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await staffAction(['owner'])
  const input = z.object({ commission: z.uuid(), expected: z.coerce.number().int().positive() }).safeParse(Object.fromEntries(form))
  if (!staff || !input.success) return fail('error.not_allowed')
  // "expected" is only compared. The database works out what is due and refuses when the screen was out of date.
  const { error } = await staff.db.rpc('pay_commission', { p_tenant: staff.site.tenantId, p_commission: input.data.commission, p_expected_paise: input.data.expected })
  return error ? dbFail(error) : saved()
}
