import type { Viewport } from 'next'
import localFont from 'next/font/local'
import { clientMessages, isPublicKey } from '@/lib/i18n'
import { I18nProvider } from '@/lib/i18n/client'
import { chosenMode, currentLang, messagesIn } from '@/lib/server/lang'
import './globals.css'

export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' }

// Made by app/fonts/build.py. The rupee sign lies alone, because the full file that holds it is as big as the alphabet.
const latin = localFont({ src: './fonts/anek-latin.woff2', variable: '--font-latin', weight: '400 800', display: 'swap', declarations: [{ prop: 'font-stretch', value: '100% 125%' }] })
const rupee = localFont({ src: './fonts/anek-rupee.woff2', variable: '--font-rupee', weight: '400 800', display: 'swap', preload: false, adjustFontFallback: false, declarations: [{ prop: 'font-stretch', value: '100% 125%' }, { prop: 'unicode-range', value: 'U+20B9' }] })

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [lang, mode] = await Promise.all([currentLang(), chosenMode()])
  return (
    <html lang={lang} className={`${latin.variable} ${rupee.variable}`} data-mode={mode} suppressHydrationWarning>
      <body><I18nProvider lang={lang} messages={clientMessages(messagesIn(lang), isPublicKey)}>{children}</I18nProvider></body>
    </html>
  )
}
