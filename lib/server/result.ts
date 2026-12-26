import 'server-only'
import { isMessageKey, t, type MessageKey } from '@/lib/i18n'

export type ActionState = { ok: boolean; message?: string; data?: unknown } | null
export type Action = (previous: ActionState, form: FormData) => Promise<ActionState>

export const fail = (key: MessageKey, values?: Record<string, string | number>): ActionState => ({ ok: false, message: t(key, values) })
export const done = (key?: MessageKey, data?: unknown): ActionState => ({ ok: true, message: key && t(key), data })

/** Database errors carry short codes such as "last_owner". Anything unexpected is logged and shown in plain words. */
export function dbFail(error: { message: string; code?: string }): ActionState {
  const key = `error.${error.message}`
  if (isMessageKey(key)) return fail(key)
  if (error.code === '23503') return fail('error.in_use')
  if (error.code === '23505') return fail('error.duplicate')
  if (error.code === '42501') return fail('error.not_allowed')
  if (error.code === '23514' || error.code?.startsWith('22')) return fail('error.bad_value')
  console.error('Unexpected database error', error.code, error.message)
  return fail('error.unexpected')
}
