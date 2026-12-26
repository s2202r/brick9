'use server'
import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'
import { isLang } from '@/lib/i18n'
import { ROLES } from '@/lib/domain/types'
import { staffAction } from './access'
import { dbFail, fail, type ActionState } from './result'
import { cookieOptions } from './supabase'

/** The choice stays on this phone. For the team it is also kept with the person, so their next phone knows it. */
export async function setLanguage(_: ActionState, form: FormData): Promise<ActionState> {
  const lang = form.get('lang')
  if (!isLang(lang)) return fail('error.bad_value')
  ;(await cookies()).set('lang', lang, { ...cookieOptions, maxAge: 31_536_000 })
  const staff = await staffAction([...ROLES])
  if (staff) {
    const { error } = await staff.db.rpc('set_my_language', { p_tenant: staff.site.tenantId, p_lang: lang })
    if (error) return dbFail(error)
  }
  revalidatePath('/', 'layout')
  return { ok: true }
}
