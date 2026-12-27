'use server'
import { randomUUID } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { gstinOk, transferReference } from '@/lib/domain/billing'
import { rupeesToPaise } from '@/lib/domain/money'
import { staffAction } from './access'
import { platformName } from './platform'
import { cleanDocument } from './images'
import { allowed } from './limits'
import { paymentProvider } from './payments'
import { dbFail, done, fail, type ActionState } from './result'
import { serviceClient } from './supabase'

const saved = () => { revalidatePath('/', 'layout'); return done('common.saved') }

export async function saveBillingDetails(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await staffAction(['owner'])
  if (!staff) return fail('error.not_allowed')
  const input = z.object({ name: z.string().trim().min(1).max(160), address: z.string().trim().min(5).max(400), state: z.string().regex(/^\d{2}$/), gstin: z.string().trim().toUpperCase().max(15) }).safeParse(Object.fromEntries(form))
  if (!input.success) return fail('error.bad_value')
  const v = input.data
  if (v.gstin && (!gstinOk(v.gstin) || v.gstin.slice(0, 2) !== v.state)) return fail('credits.badGstin')
  const { error } = await staff.db.rpc('save_billing_details', { p_tenant: staff.site.tenantId, p_name: v.name, p_address: v.address, p_state: v.state, p_gstin: v.gstin })
  return error ? dbFail(error) : saved()
}

export type Checkout = { payment: string; order: string; key: string; paise: number; title: string }

/** The form says how many credits, and nothing else. */
export async function buyCredits(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await staffAction(['owner'])
  if (!staff) return fail('error.not_allowed')
  const provider = paymentProvider()
  if (!provider) return fail('error.buying_closed')
  const credits = z.coerce.number().int().min(1).max(500).safeParse(form.get('credits'))
  if (!credits.success) return fail('error.bad_value')
  if (!(await allowed('buy', staff.site.tenantId, 20, 3600))) return fail('login.tooMany')
  const started = await staff.db.rpc('start_payment', { p_tenant: staff.site.tenantId, p_credits: credits.data })
  if (started.error) return dbFail(started.error)
  const p = z.object({ id: z.uuid(), totalPaise: z.number().int() }).parse(started.data)
  let order: string
  try {
    order = await provider.createOrder(p.id, p.totalPaise)
  } catch (error) {
    console.error(error)
    return fail('credits.noAnswer')
  }
  // The order is written down before anybody can pay it.
  const { error } = await serviceClient().rpc('attach_order', { p_payment: p.id, p_order: order })
  if (error) return dbFail(error)
  return done(undefined, { payment: p.id, order, key: provider.publicKey, paise: p.totalPaise, title: await platformName() } satisfies Checkout)
}

/** Says that money was sent, with the proof. It adds nothing by itself: the platform admin looks in the bank account first. */
export async function submitTransfer(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await staffAction(['owner'])
  if (!staff) return fail('error.not_allowed')
  const input = z.object({ credits: z.coerce.number().int().min(1).max(500), amount: z.coerce.number().min(1).max(100_000_000).optional(), reference: z.string().max(60) }).safeParse(Object.fromEntries(form))
  if (!input.success) return fail('error.bad_value')
  const reference = transferReference(input.data.reference)
  if (!reference) return fail('bank.badReference')
  const file = form.get('proof')
  if (!(file instanceof File) || file.size === 0) return fail('bank.proofNeeded')
  if (!(await allowed('buy', staff.site.tenantId, 20, 3600))) return fail('login.tooMany')
  const document = await cleanDocument(file)
  if (!document) return fail('plots.badDocument')
  const path = `${staff.site.tenantId}/${randomUUID()}.${document.ext}`
  const { error: lost } = await staff.db.storage.from('payment-proofs').upload(path, document.body, { contentType: document.type })
  if (lost) { console.error('Proof upload failed', lost.message); return fail('error.unexpected') }
  // Where a price is set the database works out the amount itself and this one is not used.
  const { error } = await staff.db.rpc('submit_transfer', { p_tenant: staff.site.tenantId, p_credits: input.data.credits, p_amount: rupeesToPaise(input.data.amount ?? 0), p_reference: reference, p_proof: path })
  if (error) return dbFail(error)
  revalidatePath('/app', 'layout')
  return done('bank.sent')
}

/** Whether the credits have arrived. The browser's own word that somebody paid counts for nothing. */
export async function creditsArrived(payment: unknown): Promise<boolean> {
  const staff = await staffAction(['owner'])
  const id = z.uuid().safeParse(payment)
  if (!staff || !id.success) return false
  const { data } = await staff.db.from('payments').select('status').eq('tenant_id', staff.site.tenantId).eq('id', id.data).maybeSingle()
  if (data?.status !== 'paid') return false
  revalidatePath('/app', 'layout')
  return true
}

export async function allowSupport(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await staffAction(['owner'])
  if (!staff) return fail('error.not_allowed')
  const input = z.object({ hours: z.coerce.number().int(), reason: z.string().trim().min(3).max(300) }).safeParse(Object.fromEntries(form))
  if (!input.success) return fail('error.bad_value')
  const { error } = await staff.db.rpc('grant_support', { p_tenant: staff.site.tenantId, p_hours: input.data.hours, p_reason: input.data.reason })
  return error ? dbFail(error) : saved()
}

export async function stopSupport(): Promise<ActionState> {
  const staff = await staffAction(['owner'])
  if (!staff) return fail('error.not_allowed')
  const { error } = await staff.db.rpc('revoke_support', { p_tenant: staff.site.tenantId })
  return error ? dbFail(error) : saved()
}
