'use client'
import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { DEFAULT_LANG, translator, type Lang, type Messages, type Translate } from '.'

const Words = createContext<Translate>(translator({}, DEFAULT_LANG))

export function I18nProvider({ lang, messages, children }: { lang: Lang; messages: Messages; children: ReactNode }) {
  const t = useMemo(() => translator(messages, lang), [messages, lang])
  return <Words value={t}>{children}</Words>
}

export const useT = () => useContext(Words)
