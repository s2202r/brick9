import type hinglish from '@/messages/hi-Latn.json'

/** Every language the app can be read in. `machine` marks the ones nobody has proofread yet; the picker says so. */
export const LANGUAGES = [
  { code: 'en', name: 'English' },
  { code: 'hi-Latn', name: 'Hinglish' },
  { code: 'hi', name: 'हिन्दी' },
  { code: 'pa', name: 'ਪੰਜਾਬੀ', machine: true },
  { code: 'mr', name: 'मराठी', machine: true },
  { code: 'gu', name: 'ગુજરાતી', machine: true },
] as const satisfies readonly { code: string; name: string; machine?: boolean }[]
export type Lang = (typeof LANGUAGES)[number]['code']
export const DEFAULT_LANG: Lang = 'en'
export const isLang = (value: unknown): value is Lang => LANGUAGES.some((l) => l.code === value)

export type MessageKey = keyof typeof hinglish
export type Messages = Record<string, string>

type Named = { name_en: string; name_hi?: string | null }
export type Translate = {
  (key: MessageKey, values?: Record<string, string | number>): string
  lang: Lang
  /** A place or unit, in Devanagari for the languages written in it. */
  place: (row: Named | null | undefined) => string
  has: (key: string) => key is MessageKey
}

export function translator(messages: Messages, lang: Lang): Translate {
  const say = (key: MessageKey, values?: Record<string, string | number>) =>
    (messages[key] ?? key).replace(/\{(\w+)\}/g, (all, name: string) => (values && name in values ? String(values[name]) : all))
  const place = (row: Named | null | undefined) => ((lang === 'hi' || lang === 'mr') && row?.name_hi) || row?.name_en || ''
  return Object.assign(say, { lang, place, has: (key: string): key is MessageKey => key in messages })
}

/** What client components may say. Sending only these keeps pages light; a test fails when a component needs more. */
const PUBLIC_GROUPS = ['common', 'errorScreen', 'offline', 'lang', 'unit', 'facing', 'plot', 'tray', 'book', 'find', 'ask', 'report', 'slider', 'group', 'enq', 'offer', 'review', 'tool', 'install']
const STAFF_GROUPS = ['visits', 'visit', 'gps', 'file', 'login', 'ownEmail', 'team', 'plots', 'role', 'leads', 'denied', 'import', 'level', 'domain', 'away', 'notify', 'messages', 'nav', 'profile', 'credits', 'signup', 'type', 'stage', 'furnish', 'spec', 'provider', 'hero', 'scene', 'bank', 'areas', 'care', 'trades', 'quotes', 'invoice']
const CLIENT_KEYS = ['error.unexpected', 'error.bad_value']
/** Words the public website sends to a phone. Staff and platform layouts add the rest. */
export const isPublicKey = (key: string) => PUBLIC_GROUPS.includes(key.split('.')[0]!) || CLIENT_KEYS.includes(key)
export const isClientKey = (key: string) => isPublicKey(key) || STAFF_GROUPS.includes(key.split('.')[0]!)
export const clientMessages = (messages: Messages, wanted: (key: string) => boolean): Messages => Object.fromEntries(Object.entries(messages).filter(([key]) => wanted(key)))
