'use server'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { safeNextPath } from '@/lib/domain/host'
import { normalisePhone } from '@/lib/domain/phone'
import { normaliseEmail } from '@/lib/domain/providers'
import { isLang } from '@/lib/i18n'
import { looksHuman } from './human'
import { supabaseSendsEmail } from './env'
import { integration, sendCodeByEmail } from './integrations'
import { allowed, clientAddress } from './limits'
import { dropPush } from './notify-actions'
import { isPlatformHost } from './platform'
import { dbFail, done, fail, type ActionState } from './result'
import { currentSite, phoneFormats, requestHost } from './site'
import { cookieOptions, serviceClient, sessionClient } from './supabase'

type Who = { phone: string } | { email: string }
/** The form sends either a phone or an email. */
async function readWho(form: FormData): Promise<Who | null> {
  const typed = z.string().max(254).safeParse(form.get('email') ?? '')
  if (typed.success && typed.data) { const email = normaliseEmail(typed.data); return email ? { email } : null }
  const input = z.string().max(30).safeParse(form.get('phone'))
  if (!input.success) return null
  for (const format of await phoneFormats()) {
    const phone = normalisePhone(input.data, format)
    if (phone) return { phone }
  }
  return null
}
const nameOf = (who: Who) => ('phone' in who ? who.phone : who.email)
const badWho = (form: FormData) => fail(form.get('email') ? 'login.badEmail' : 'login.badPhone')

async function sendCode(who: Who): Promise<ActionState> {
  // With the admin's own email company the app makes the code and sends it. Without one, Supabase sends, but only to its own project's members.
  if ('email' in who && (await integration('email'))) {
    const { data, error } = await serviceClient().auth.admin.generateLink({ type: 'magiclink', email: who.email })
    if (error) { console.error('Code request failed', error.code); return fail('login.notSent') }
    try { await sendCodeByEmail(who.email, data.properties.email_otp) } catch (failure) {
      console.error('Code was not sent', failure instanceof Error ? failure.message : failure)
      return fail('login.notSent')
    }
    return null
  }
  if ('email' in who && !supabaseSendsEmail()) return fail('login.emailNotReady')
  const { error } = await (await sessionClient()).auth.signInWithOtp(who)
  if (!error) return null
  console.error('Code request failed', error.code)
  if ('email' in who) return fail('login.emailNotReady')
  return fail(error.status === 429 ? 'login.tooMany' : 'login.notSent')
}

/** The tenant id, null for the platform's own site, or undefined when the host is neither. */
async function loginScope(): Promise<string | null | undefined> {
  if (await isPlatformHost(await requestHost())) return null
  return (await currentSite())?.tenantId
}

export async function requestCode(_: ActionState, form: FormData): Promise<ActionState> {
  const scope = await loginScope()
  if (scope === undefined) return fail('error.not_allowed')
  const who = await readWho(form)
  if (!who) return badWho(form)
  if (!(await allowed('otp-ip', await clientAddress(), 20, 3600)) || !(await allowed('otp-phone', nameOf(who), 5, 3600))) return fail('login.tooMany')

  const { data: may, error } = 'phone' in who ? await serviceClient().rpc('may_receive_code', { p_phone: who.phone, p_tenant: scope as string })
    : await serviceClient().rpc('may_receive_email_code', { p_email: who.email, p_tenant: scope as string })
  if (error) return dbFail(error)
  const failed = may ? await sendCode(who) : null
  // The same answer either way, so the form does not reveal who works here.
  return failed ?? done('login.sent', { to: nameOf(who) })
}

/** On the platform's own address anyone may ask for a code, to open a business. Hence the bot check, and tighter limits. */
export async function requestSignupCode(_: ActionState, form: FormData): Promise<ActionState> {
  const host = await requestHost()
  if (!host || !(await isPlatformHost(host))) return fail('error.not_allowed')
  const who = await readWho(form)
  if (!who) return badWho(form)
  if (!(await looksHuman(host, form))) return fail('book.tryAgain')
  if (!(await allowed('signup-ip', await clientAddress(), 10, 3600)) || !(await allowed('signup-all', 'codes', 300, 3600)) || !(await allowed('otp-phone', nameOf(who), 5, 3600))) return fail('login.tooMany')
  return (await sendCode(who)) ?? done('login.sent', { to: nameOf(who) })
}

export async function verifyCode(_: ActionState, form: FormData): Promise<ActionState> {
  const scope = await loginScope()
  if (scope === undefined) return fail('error.not_allowed')
  const who = await readWho(form)
  const token = z.string().trim().regex(/^\d{6}$/).safeParse(form.get('code'))
  if (!who || !token.success) return fail('login.badCode')
  if (!(await allowed('verify-phone', nameOf(who), 10, 900)) || !(await allowed('verify-ip', await clientAddress(), 40, 900))) return fail('login.tooMany')

  const db = await sessionClient()
  const { data, error } = await db.auth.verifyOtp('phone' in who ? { phone: who.phone, token: token.data, type: 'sms' } : { email: who.email, token: token.data, type: 'email' })
  if (error) return fail('login.badCode')
  if (scope !== null && data.user) {
    // The language this person chose, on whichever phone they chose it.
    const { data: me } = await db.from('memberships').select('lang').eq('tenant_id', scope).eq('user_id', data.user.id).maybeSingle()
    if (isLang(me?.lang)) (await cookies()).set('lang', me.lang, { ...cookieOptions, maxAge: 31_536_000 })
  }
  redirect(safeNextPath(form.get('next')?.toString(), scope === null ? '/admin' : '/app'))
}

export async function logout(pushAddress?: unknown, home?: unknown): Promise<void> {
  // A phone that is handed on must not go on showing this person's news.
  if (typeof pushAddress === 'string') await dropPush(pushAddress)
  await (await sessionClient()).auth.signOut({ scope: 'local' })
  if (home === true) redirect('/')
  redirect(await isPlatformHost(await requestHost()) ? '/admin/login' : '/app/login')
}
