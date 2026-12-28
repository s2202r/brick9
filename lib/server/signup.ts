'use server'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { POLICY_DATE } from '@/lib/domain/policies'
import { BUSINESS_KINDS, roleOf } from '@/lib/domain/trades'
import { currentUserId } from './access'
import { dealerPattern, connectAddress } from './dealer-address'
import { currentLang } from './lang'
import { allowed } from './limits'
import { isPlatformHost } from './platform'
import { dbFail, fail, type ActionState } from './result'
import { readPhone, requestHost } from './site'
import { serviceClient, sessionClient } from './supabase'

/** Kept with the new business, to know which text its owner agreed to. */
const business = z.object({
  person: z.string().trim().min(1).max(80), name: z.string().trim().min(1).max(80), slug: z.string().trim().toLowerCase().max(42),
  accent: z.string().regex(/^#[0-9a-f]{6}$/), phone: z.string().trim().max(30), terms: z.literal('on'), kind: z.enum(BUSINESS_KINDS),
})

/** Opens a business for the person who is logged in here. Their identity and the web address come from the server. */
export async function openBusiness(_: ActionState, form: FormData): Promise<ActionState> {
  const [host, user] = [await requestHost(), await currentUserId()]
  if (!host || !(await isPlatformHost(host)) || !user) return fail('error.not_allowed')
  const input = business.safeParse(Object.fromEntries(form))
  if (!input.success) return fail(form.get('terms') === 'on' ? 'error.bad_value' : 'signup.termsNeeded')
  const v = input.data
  const trades = z.array(z.uuid()).max(8).safeParse(v.kind === 'service' ? form.getAll('trades') : [])
  if (!trades.success) return fail('error.too_many_trades')
  if (v.kind === 'service' && trades.data.length === 0) return fail('error.nothing_offered')
  const contact = v.phone ? await readPhone(v.phone) : null
  if (v.phone && !contact) return fail('error.bad_phone')
  if (!(await allowed('open-business', user, 20, 3600))) return fail('login.tooMany')
  const pattern = await dealerPattern()
  const { data, error } = await serviceClient().rpc('create_tenant', {
    p_user: user, p_person: v.person, p_name: v.name, p_slug: v.slug, p_accent: v.accent, p_contact: contact as string, p_lang: await currentLang(), p_base_host: pattern, p_terms: POLICY_DATE, p_role: roleOf(v.kind) as string, p_trades: trades.data,
  })
  if (error) return dbFail(error)
  await connectAddress(data, pattern.replace('*', v.slug))
  redirect('/onboarding')
}

export async function leave(): Promise<void> {
  await (await sessionClient()).auth.signOut({ scope: 'local' })
  redirect('/')
}
