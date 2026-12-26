import hinglish from '@/messages/hi-Latn.json'

/** Hinglish is the default. Phase 4 adds hi and en files with the same keys. */
export const LOCALES = { 'hi-Latn': hinglish } as const
export type Locale = keyof typeof LOCALES
export const DEFAULT_LOCALE: Locale = 'hi-Latn'

export type MessageKey = keyof typeof hinglish
export type Translate = (key: MessageKey, values?: Record<string, string | number>) => string

export function translator(locale: Locale = DEFAULT_LOCALE): Translate {
  const messages = LOCALES[locale]
  return (key, values) => messages[key].replace(/\{(\w+)\}/g, (all, name: string) => (values && name in values ? String(values[name]) : all))
}

export const t = translator()

export function isMessageKey(key: string): key is MessageKey {
  return key in hinglish
}
