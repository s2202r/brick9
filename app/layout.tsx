import type { Viewport } from 'next'
import { clientMessages, isPublicKey } from '@/lib/i18n'
import { I18nProvider } from '@/lib/i18n/client'
import { currentLang, messagesIn } from '@/lib/server/lang'
import './globals.css'

export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' }

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = await currentLang()
  return (
    <html lang={lang}>
      <body><I18nProvider lang={lang} messages={clientMessages(messagesIn(lang), isPublicKey)}>{children}</I18nProvider></body>
    </html>
  )
}
