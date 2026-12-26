import type { Metadata } from 'next'
import { StaffWords } from '@/components/ui/staff-words'
import { DEFAULT_ACCENT, themeCss } from '@/lib/domain/theme'
import { platformName } from '@/lib/server/env'

export const dynamic = 'force-dynamic'
export const generateMetadata = (): Metadata => ({ title: { default: platformName(), template: `%s | ${platformName()}` }, robots: { index: false, follow: false } })

export default function PlatformLayout({ children }: { children: React.ReactNode }) {
  return (
    <StaffWords>
      <style dangerouslySetInnerHTML={{ __html: themeCss(DEFAULT_ACCENT) }} />
      {children}
    </StaffWords>
  )
}
