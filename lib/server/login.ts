'use server'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { safeNextPath } from '@/lib/domain/host'
import { normalisePhone } from '@/lib/domain/phone'
import { platformHost } from './env'
import { looksHuman } from './human'
import { allowed, clientAddress } from './limits'
import { dropPush } from './notify-actions'
import { dbFail, done, fail, type ActionState } from './result'
import { currentSite, phoneFormats, requestHost } from './site'
import { serviceClient, sessionClient } from './supabase'

async function readPhone(form: FormData): Promise<string | null> {
  const input = z.string().max(30).safeParse(form.get('phone'))
  if (!input.success) return null
  for (const format of await phoneFormats()) {
    const phone = normalisePhone(input.data, format)
    if (phone) return phone
  }
  return null
}

/** The tenant id, null for the platform's own site, or undefined when the host is neither. */
async function loginScope(): Promise<string | null | undefined> {
  if ((await requestHost()) === platformHost()) return null
  return (await currentSite())?.tenantId
}

export async function requestCode(_: ActionState, form: FormData): Promise<ActionState> {
  const scope = await loginScope()
  if (scope === undefined) return fail('error.not_allowed')
  const phone = await readPhone(form)
  if (!phone) return fail('login.badPhone')
  if (!(await allowed('otp-ip', await clientAddress(), 20, 3600)) || !(await allowed('otp-phone', phone, 5, 3600))) return fail('login.tooMany')

  const { data: may, error } = await serviceClient().rpc('may_receive_code', { p_phone: phone, p_tenant: scope as string })
  if (error) return dbFail(error)
  if (may) {
    const { error: sendError } = await (await sessionClient()).auth.signInWithOtp({ phone })
    if (sendError) {
      console.error('Code request failed', sendError.code)
      return fail(sendError.status === 429 ? 'login.tooMany' : 'login.notSent')
    }
  }
  // The same answer either way, so the form does not reveal who works here.
  return done('login.sent', { phone })
}

/** On the platform's own address anyone may ask for a code, to open a business. Hence the bot check, and tighter limits. */
export async function requestSignupCode(_: ActionState, form: FormData): Promise<ActionState> {
  const host = await requestHost()
  if (!host || host !== platformHost()) return fail('error.not_allowed')
  const phone = await readPhone(form)
  if (!phone) return fail('login.badPhone')
  if (!(await looksHuman(host, form))) return fail('book.tryAgain')
  if (!(await allowed('signup-ip', await clientAddress(), 10, 3600)) || !(await allowed('signup-all', 'codes', 300, 3600)) || !(await allowed('otp-phone', phone, 5, 3600))) return fail('login.tooMany')
  const { error } = await (await sessionClient()).auth.signInWithOtp({ phone })
  if (error) {
    console.error('Code request failed', error.code)
    return fail(error.status === 429 ? 'login.tooMany' : 'login.notSent')
  }
  return done('login.sent', { phone })
}

export async function verifyCode(_: ActionState, form: FormData): Promise<ActionState> {
  const scope = await loginScope()
  if (scope === undefined) return fail('error.not_allowed')
  const phone = await readPhone(form)
  const token = z.string().trim().regex(/^\d{6}$/).safeParse(form.get('code'))
  if (!phone || !token.success) return fail('login.badCode')
  if (!(await allowed('verify-phone', phone, 10, 900)) || !(await allowed('verify-ip', await clientAddress(), 40, 900))) return fail('login.tooMany')

  const { error } = await (await sessionClient()).auth.verifyOtp({ phone, token: token.data, type: 'sms' })
  if (error) return fail('login.badCode')
  redirect(safeNextPath(form.get('next')?.toString(), scope === null ? '/admin' : '/app'))
}

export async function logout(pushAddress?: unknown): Promise<void> {
  // A phone that is handed on must not go on showing this person's news.
  if (typeof pushAddress === 'string') await dropPush(pushAddress)
  await (await sessionClient()).auth.signOut({ scope: 'local' })
  redirect((await requestHost()) === platformHost() ? '/admin/login' : '/app/login')
}
