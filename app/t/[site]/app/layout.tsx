import type { Metadata } from 'next'
import { CatchInstall } from '@/components/ui/catch-install'
import { AppShell } from '@/components/ui/install'
import { StaffWords } from '@/components/ui/staff-words'
import { Toaster } from '@/components/ui/toast'
import { OfflineBanner } from '@/components/ui/offline-banner'
import { getSite } from '@/lib/server/site'

/** The team's app. Visitors of the website are offered another one, in the public layout. */
export async function generateMetadata({ params }: { params: Promise<{ site: string }> }): Promise<Metadata> {
  return { robots: { index: false, follow: false }, manifest: '/manifest.webmanifest', appleWebApp: { capable: true, title: (await getSite((await params).site)).name } }
}

export default function StaffShell({ children }: { children: React.ReactNode }) {
  return <StaffWords><div className="min-h-dvh"><CatchInstall /><AppShell /><OfflineBanner />{children}<Toaster /></div></StaffWords>
}
