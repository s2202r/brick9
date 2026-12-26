import type { Metadata } from 'next'
import { AppShell } from '@/components/ui/install'
import { StaffWords } from '@/components/ui/staff-words'
import { Toaster } from '@/components/ui/toast'
import { OfflineBanner } from '@/components/ui/offline-banner'
import { getSite } from '@/lib/server/site'

/** Only staff pages offer to install the app; a buyer on the website is never asked to. */
export async function generateMetadata({ params }: { params: Promise<{ site: string }> }): Promise<Metadata> {
  return { robots: { index: false, follow: false }, manifest: '/manifest.webmanifest', appleWebApp: { capable: true, title: (await getSite((await params).site)).name } }
}

export default function StaffShell({ children }: { children: React.ReactNode }) {
  return <StaffWords><div data-theme="staff" className="min-h-dvh"><AppShell /><OfflineBanner />{children}<Toaster /></div></StaffWords>
}
