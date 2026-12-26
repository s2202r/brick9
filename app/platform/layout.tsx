import type { Metadata } from 'next'
import { DEFAULT_ACCENT, themeCss } from '@/lib/domain/theme'
import { platformName } from '@/lib/server/env'

export const dynamic = 'force-dynamic'
export const generateMetadata = (): Metadata => ({ title: { default: platformName(), template: `%s | ${platformName()}` }, robots: { index: false, follow: false } })

export default function PlatformLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: themeCss(DEFAULT_ACCENT) }} />
      {children}
    </>
  )
}
