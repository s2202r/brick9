import { ModeButton } from '@/components/ui/mode'
import { Building2, Flag, Inbox, IndianRupee, Menu } from 'lucide-react'
import { redirect } from 'next/navigation'
import { BottomNav } from '@/components/ui/bottom-nav'
import { Button } from '@/components/ui/button'
import { OfflineBanner } from '@/components/ui/offline-banner'
import { PermissionDenied } from '@/components/ui/states'
import { getT } from '@/lib/server/lang'
import { currentUserId, platformAdmin } from '@/lib/server/access'
import { platformName } from '@/lib/server/platform'
import { logout } from '@/lib/server/login'

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const t = await getT()
  if (!(await currentUserId())) redirect('/admin/login')
  const admin = await platformAdmin()
  const out = <form action={logout}><Button type="submit" variant="quiet" size="sm">{t('profile.logout')}</Button></form>
  if (!admin) return <div className="min-h-dvh"><PermissionDenied />{out}</div>
  return (
    <div className="min-h-dvh pb-28 lg:pb-10 lg:pl-68">
      <OfflineBanner />
      <header className="dusk sticky top-0 z-20 border-b border-line bg-surface shadow-soft lg:left-68"><div className="flex min-h-14 items-center justify-between gap-3 px-4 lg:px-10"><p className="mr-auto font-bold">{t('admin.title')}</p><ModeButton />{out}</div></header>
      <div className="rise mx-auto max-w-4xl px-4 pt-6 has-[.wide-page]:max-w-7xl lg:px-10">
        <main>{children}</main>
      </div>
      <BottomNav brand={await platformName()} label={t('admin.title')} items={[
        { href: '/admin/tenants', label: t('admin.tenants'), icon: <Building2 /> },
        { href: '/admin/payments', label: t('admin.payments'), icon: <IndianRupee /> },
        { href: '/admin/abuse', label: t('admin.reports'), icon: <Flag /> },
        { href: '/admin/area-requests', label: t('admin.requests'), icon: <Inbox /> },
        { href: '/admin', label: t('nav.menu'), icon: <Menu /> },
      ]} />
    </div>
  )
}
