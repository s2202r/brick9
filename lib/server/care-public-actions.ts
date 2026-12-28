'use server'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { CARE_TYPES } from '@/lib/domain/care'
import { formatRupees } from '@/lib/domain/money'
import { isLang } from '@/lib/i18n'
import { isToken } from './care-public'
import { looksHuman } from './human'
import { getT, translatorIn } from './lang'
import { allowed, clientAddress } from './limits'
import { dbFail, done, fail, type ActionState } from './result'
import { sendSoon } from './sender'
import { currentSite, readPhone, requestHost } from './site'
import { serviceClient } from './supabase'

const none = z.literal('').transform(() => null)
const wanted = z.object({ service: z.uuid(), type: z.enum(CARE_TYPES), name: z.string().trim().min(2).max(80), phone: z.string().max(30), area: z.union([none, z.uuid()]).default(null), label: z.string().trim().min(2).max(160), message: z.string().trim().max(1000).default('') })

/** A land owner asks on the website. The number is not proven, so nothing opens: the dealer calls and sends the link. */
export async function requestCare(_: ActionState, form: FormData): Promise<ActionState> {
  const [site, host] = [await currentSite(), await requestHost()]
  if (!site || !host) return fail('error.unexpected')
  if (form.get('agree') !== 'on' || form.get('mine') !== 'on') return fail('buyer.tickFirst')
  const input = wanted.safeParse(Object.fromEntries(form))
  if (!input.success) return fail('error.bad_value')
  const v = input.data
  const phone = await readPhone(v.phone)
  if (!phone) return fail('error.bad_phone')
  if (!(await looksHuman(host, form))) return fail('book.tryAgain')
  const [byPhone, byAddress] = await Promise.all([allowed('enquiry', `${site.tenantId}:${phone}`, 5, 86_400), allowed('enquiry-from', await clientAddress(), 20, 3600)])
  if (!byPhone || !byAddress) return fail('login.tooMany')
  const shown = form.get('lang')
  const t = isLang(shown) ? translatorIn(shown) : await getT()
  const { error } = await serviceClient().rpc('request_care', { p_tenant: site.tenantId, p_host: host, p_service: v.service, p_name: v.name, p_phone: phone, p_area: v.area as string, p_type: v.type, p_label: v.label, p_note: v.message, p_consent: `${t('enq.mine')} ${t('enq.careConsent', { tenant: site.name })}` })
  if (error) return dbFail(error)
  sendSoon()
  return done()
}

const reply = z.object({ token: z.string().refine(isToken), what: z.enum(['job', 'plan', 'cost', 'stop']), id: z.uuid(), price: z.coerce.number().int().min(0), yes: z.enum(['yes', 'no']) })

/** The land owner's yes or no, from their own page. The words they agreed to are kept with it. */
export async function answerCare(_: ActionState, form: FormData): Promise<ActionState> {
  const [site, input, t] = [await currentSite(), reply.safeParse(Object.fromEntries(form)), await getT()]
  if (!site || !input.success) return fail('error.not_allowed')
  const v = input.data
  const yes = v.yes === 'yes'
  if (yes && v.what !== 'cost' && form.get('agree') !== 'on') return fail('buyer.tickFirst')
  if (!(await allowed('care-answer', await clientAddress(), 60, 3600))) return fail('login.tooMany')
  const { error } = await serviceClient().rpc('care_client_answer', { p_tenant: site.tenantId, p_token: v.token, p_what: v.what, p_id: v.id, p_yes: yes, p_price: v.price, p_text: yes ? `${t('mycare.agree', { tenant: site.name })} ${formatRupees(v.price)}` : '' })
  if (error) return dbFail(error)
  revalidatePath('/', 'layout')
  sendSoon()
  return done('mycare.thanks')
}

export async function sellFromCare(_: ActionState, form: FormData): Promise<ActionState> {
  const [site, t] = [await currentSite(), await getT()]
  const input = z.object({ token: z.string().refine(isToken), property: z.uuid() }).safeParse(Object.fromEntries(form))
  if (!site || !input.success) return fail('error.not_allowed')
  if (!(await allowed('care-answer', await clientAddress(), 60, 3600))) return fail('login.tooMany')
  const { error } = await serviceClient().rpc('care_client_sell', { p_tenant: site.tenantId, p_token: input.data.token, p_property: input.data.property, p_consent: t('mycare.sellHelp', { tenant: site.name }) })
  if (error) return dbFail(error)
  sendSoon()
  return done('mycare.sellSent')
}
