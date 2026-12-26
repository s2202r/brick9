import 'server-only'
import { cookies } from 'next/headers'
import { cache } from 'react'
import { DEFAULT_LANG, isLang, translator, type Lang, type MessageKey, type Messages, type Translate } from '@/lib/i18n'
import en from '@/messages/en.json'
import gu from '@/messages/gu.json'
import hi from '@/messages/hi.json'
import hinglish from '@/messages/hi-Latn.json'
import mr from '@/messages/mr.json'
import pa from '@/messages/pa.json'

export const DICTIONARIES: Record<Lang, Messages> = { 'hi-Latn': hinglish, en, hi, pa, mr, gu }

/** A phrase missing from a language is shown in English. The platform admin screens exist only in English, inside the Hinglish file, which lists every key. */
export const messagesIn = (lang: Lang): Messages => (lang === 'hi-Latn' ? hinglish : { ...hinglish, ...en, ...DICTIONARIES[lang] })
export const translatorIn = (lang: Lang): Translate => translator(messagesIn(lang), lang)

export const currentLang = cache(async (): Promise<Lang> => {
  const chosen = (await cookies()).get('lang')?.value
  return isLang(chosen) ? chosen : DEFAULT_LANG
})

/** Light or dark, if the visitor chose. Otherwise the page follows the phone. */
export async function chosenMode(): Promise<'light' | 'dark' | undefined> {
  const mode = (await cookies()).get('mode')?.value
  return mode === 'light' || mode === 'dark' ? mode : undefined
}

/** The words for this request. Every server component and action asks for its own. */
export const getT = cache(async (): Promise<Translate> => translatorIn(await currentLang()))

export const pageTitle = (key: MessageKey) => async () => ({ title: (await getT())(key) })

export function isMessageKey(key: string): key is MessageKey {
  return key in hinglish
}
