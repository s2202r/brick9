import { Inbox, MapPinned, MessageCircle, Ruler, Scale } from 'lucide-react'
import { redirect } from 'next/navigation'
import { BottomNav } from '@/components/ui/bottom-nav'
import { Button } from '@/components/ui/button'
import { OfflineBanner } from '@/components/ui/offline-banner'
import { PermissionDenied } from '@/components/ui/states'
import { getT } from '@/lib/server/lang'
import { currentUserId, platformAdmin } from '@/lib/server/access'
import { platformName } from '@/lib/server/env'
import { logout } from '@/lib/server/login'

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const t = await getT()
  if (!(await currentUserId())) redirect('/admin/login')
  const admin = await platformAdmin()
  const out = <form action={logout}><Button type="submit" variant="quiet" size="sm">{t('profile.logout')}</Button></form>
  if (!admin) return <div data-theme="staff" className="min-h-dvh"><PermissionDenied />{out}</div>
  return (
    <div data-theme="staff" className="min-h-dvh pb-28 lg:pb-10 lg:pl-56">
      <OfflineBanner />
      <div className="mx-auto max-w-4xl px-4 pt-4 lg:px-10 lg:pt-6">
        <div className="mb-3 flex items-center justify-between"><p className="text-base text-ink-soft">{t('admin.title')}</p>{out}</div>
        <main>{children}</main>
      </div>
      <BottomNav brand={platformName()} label={t('admin.title')} items={[
        { href: '/admin/locations', label: t('admin.locations'), icon: <MapPinned /> },
        { href: '/admin/area-requests', label: t('admin.requests'), icon: <Inbox /> },
        { href: '/admin/land-units', label: t('admin.units'), icon: <Ruler /> },
        { href: '/admin/state-rules', label: t('admin.rules'), icon: <Scale /> },
        { href: '/admin/messages', label: t('admin.messages'), icon: <MessageCircle /> },
      ]} />
    </div>
  )
}
