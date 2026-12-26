import type { Metadata } from 'next'
import { AppShell } from '@/components/ui/install'
import { Toaster } from '@/components/ui/toast'
import { OfflineBanner } from '@/components/ui/offline-banner'

export const metadata: Metadata = { robots: { index: false, follow: false } }

export default function StaffShell({ children }: { children: React.ReactNode }) {
  return <div data-theme="staff" className="min-h-dvh"><AppShell /><OfflineBanner />{children}<Toaster /></div>
}
