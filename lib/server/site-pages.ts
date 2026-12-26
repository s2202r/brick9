'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { SITE_PAGES } from '@/lib/domain/pages'
import { staffAction } from './access'
import { dbFail, done, fail, type ActionState } from './result'
import { sendSoon } from './sender'

const saved = () => { revalidatePath('/', 'layout'); return done('common.saved') }

/** Which pages the website's menu shows. */
export async function savePages(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await staffAction(['owner'])
  if (!staff) return fail('error.not_allowed')
  const { error } = await staff.db.from('tenant_settings').update({ site_pages: SITE_PAGES.filter((p) => form.getAll('pages').includes(p)) }).eq('tenant_id', staff.site.tenantId)
  return error ? dbFail(error) : saved()
}

const item = z.object({ kind: z.enum(['testimonial', 'job']), title: z.string().trim().min(2).max(80), place: z.string().trim().max(80).default(''), body: z.string().trim().min(3).max(1000) })

/** A customer's words need the owner's tick that they are real and that the customer agreed. */
export async function addItem(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await staffAction(['owner'])
  if (!staff) return fail('error.not_allowed')
  const input = item.safeParse(Object.fromEntries(form))
  if (!input.success) return fail('error.bad_value')
  if (input.data.kind === 'testimonial' && form.get('real') !== 'on') return fail('pages.realFirst')
  const { error } = await staff.db.from('site_items').insert({ ...input.data, tenant_id: staff.site.tenantId, permitted_at: input.data.kind === 'testimonial' ? new Date().toISOString() : null })
  return error ? dbFail(error) : saved()
}

export async function removeItem(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await staffAction(['owner'])
  const id = z.uuid().safeParse(form.get('id'))
  if (!staff || !id.success) return fail('error.not_allowed')
  const { error } = await staff.db.from('site_items').delete().eq('tenant_id', staff.site.tenantId).eq('id', id.data)
  return error ? dbFail(error) : saved()
}

export async function closeEnquiry(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await staffAction(['owner', 'manager'])
  const id = z.uuid().safeParse(form.get('id'))
  if (!staff || !id.success) return fail('error.not_allowed')
  const { error } = await staff.db.rpc('close_enquiry', { p_tenant: staff.site.tenantId, p_enquiry: id.data })
  return error ? dbFail(error) : saved()
}

export async function enquiryToLead(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await staffAction(['owner', 'manager'])
  const input = z.object({ id: z.uuid(), area: z.uuid() }).safeParse(Object.fromEntries(form))
  if (!staff) return fail('error.not_allowed')
  if (!input.success) return fail('error.bad_value')
  const { data, error } = await staff.db.rpc('enquiry_to_lead', { p_tenant: staff.site.tenantId, p_enquiry: input.data.id, p_area: input.data.area })
  if (error) return dbFail(error)
  const lead = z.object({ lead: z.uuid() }).safeParse(data)
  if (!lead.success) return fail('leads.already')
  revalidatePath('/', 'layout')
  sendSoon()
  redirect(`/app/leads/${lead.data.lead}`)
}
