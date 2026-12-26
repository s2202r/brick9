import type { Viewport } from 'next'
import { clientMessages, isPublicKey } from '@/lib/i18n'
import { I18nProvider } from '@/lib/i18n/client'
import { chosenMode, currentLang, messagesIn } from '@/lib/server/lang'
import './globals.css'

export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' }

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [lang, mode] = await Promise.all([currentLang(), chosenMode()])
  return (
    <html lang={lang} data-mode={mode} suppressHydrationWarning>
      <body><I18nProvider lang={lang} messages={clientMessages(messagesIn(lang), isPublicKey)}>{children}</I18nProvider></body>
    </html>
  )
}
