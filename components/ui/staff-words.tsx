import type { ReactNode } from 'react'
import { clientMessages, isClientKey } from '@/lib/i18n'
import { I18nProvider } from '@/lib/i18n/client'
import { currentLang, messagesIn } from '@/lib/server/lang'

/** All client words, for the staff app and the platform. The public site gets a shorter list. */
export async function StaffWords({ children }: { children: ReactNode }) {
  const lang = await currentLang()
  return <I18nProvider lang={lang} messages={clientMessages(messagesIn(lang), isClientKey)}>{children}</I18nProvider>
}
