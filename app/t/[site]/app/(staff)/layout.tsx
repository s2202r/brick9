import { CalendarCheck, LandPlot, MapPinned, User, Users } from 'lucide-react'
import { BottomNav, type NavItem } from '@/components/ui/bottom-nav'
import { Button } from '@/components/ui/button'
import { PermissionDenied } from '@/components/ui/states'
import { t } from '@/lib/i18n'
import { staffPage } from '@/lib/server/access'
import { logout } from '@/lib/server/login'
import { getSite } from '@/lib/server/site'

export default async function StaffLayout({ children, params }: { children: React.ReactNode; params: Promise<{ site: string }> }) {
  const site = await getSite((await params).site)
  const staff = await staffPage(site)
  if (!staff) {
    return (
      <>
        <PermissionDenied help={t('denied.notMember', { tenant: site.name })} />
        <form action={logout} className="mx-auto max-w-md px-4"><Button type="submit" variant="secondary">{t('profile.logout')}</Button></form>
      </>
    )
  }
  const { role } = staff.membership
  const items: NavItem[] = [
    { href: '/app', label: t('nav.today'), icon: <CalendarCheck /> },
    { href: '/app/plots', label: t('nav.plots'), icon: <LandPlot /> },
    ...(role === 'owner' ? [
      { href: '/app/team', label: t('nav.team'), icon: <Users /> },
      { href: '/app/settings/locations', label: t('nav.areas'), icon: <MapPinned /> },
    ] : []),
    { href: '/app/profile', label: t('nav.profile'), icon: <User /> },
  ]
  return (
    <div className="pb-28 lg:pb-10 lg:pl-56">
      <main className="mx-auto max-w-3xl px-4 pt-5 lg:px-10 lg:pt-8">{children}</main>
      <BottomNav items={items} label={t('nav.label')} brand={site.name} />
    </div>
  )
}
