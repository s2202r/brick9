'use server'
import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'
import { isLang } from '@/lib/i18n'
import { fail, type ActionState } from './result'
import { cookieOptions } from './supabase'

/** The choice stays on this phone, for people with and without a login. */
export async function setLanguage(_: ActionState, form: FormData): Promise<ActionState> {
  const lang = form.get('lang')
  if (!isLang(lang)) return fail('error.bad_value')
  ;(await cookies()).set('lang', lang, { ...cookieOptions, maxAge: 31_536_000 })
  revalidatePath('/', 'layout')
  return { ok: true }
}
