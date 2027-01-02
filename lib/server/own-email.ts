'use server'
import { createHmac, randomInt } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { normaliseEmail } from '@/lib/domain/providers'
import { currentUserId } from './access'
import { secretKey } from './env'
import { integration, sendCodeByEmail } from './integrations'
import { allowed } from './limits'
import { dbFail, done, fail, type ActionState } from './result'
import { serviceClient } from './supabase'

/* Somebody who is logged in adds an email address to their own login. Who that is comes from the session, never from the form. */
const hash = (user: string, code: string) => createHmac('sha256', secretKey()).update(`own-email:${user}:${code}`).digest('hex')

export async function askOwnEmail(_: ActionState, form: FormData): Promise<ActionState> {
  const user = await currentUserId()
  if (!user) return fail('error.not_allowed')
  const email = normaliseEmail(String(form.get('email') ?? ''))
  if (!email) return fail('login.badEmail')
  if (!(await integration('email'))) return fail('ownEmail.notYet')
  if (!(await allowed('own-email', user, 5, 3600)) || !(await allowed('otp-phone', email, 5, 3600))) return fail('login.tooMany')
  const code = String(randomInt(1_000_000)).padStart(6, '0')
  const { error } = await serviceClient().rpc('start_own_email', { p_user: user, p_email: email, p_hash: hash(user, code) })
  if (error) return dbFail(error)
  try { await sendCodeByEmail(email, code) } catch (failure) {
    console.error('Code was not sent', failure instanceof Error ? failure.message : failure)
    return fail('login.notSent')
  }
  return done('login.sent', { to: email })
}

export async function saveOwnEmail(_: ActionState, form: FormData): Promise<ActionState> {
  const user = await currentUserId()
  if (!user) return fail('error.not_allowed')
  const code = z.string().trim().regex(/^\d{6}$/).safeParse(form.get('code'))
  if (!code.success) return fail('login.badCode')
  const db = serviceClient()
  const { data: email, error } = await db.rpc('check_own_email', { p_user: user, p_hash: hash(user, code.data) })
  if (error) return dbFail(error)
  if (!email) return fail('login.badCode')
  const changed = await db.auth.admin.updateUserById(user, { email, email_confirm: true })
  if (changed.error) { console.error('Email was not saved', changed.error.code); return fail('error.unexpected') }
  const taken = await db.rpc('finish_own_email', { p_user: user })
  if (taken.error) return dbFail(taken.error)
  revalidatePath('/', 'layout')
  return done('ownEmail.saved')
}
