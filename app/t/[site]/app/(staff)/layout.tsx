import { CalendarCheck, Contact, LandPlot, MapPinned, Menu, Plus } from 'lucide-react'
import { LogoutButton } from '@/components/away/logout'
import { QueuedLeads } from '@/components/away/queued-leads'
import { StaffPhone } from '@/components/away/staff-phone'
import { BottomNav, type NavItem } from '@/components/ui/bottom-nav'
import { PermissionDenied } from '@/components/ui/states'
import { getT } from '@/lib/server/lang'
import { staffPage } from '@/lib/server/access'
import { getSite } from '@/lib/server/site'

export default async function StaffLayout({ children, params }: { children: React.ReactNode; params: Promise<{ site: string }> }) {
  const t = await getT()
  const site = await getSite((await params).site)
  const staff = await staffPage(site)
  if (!staff) {
    return (
      <>
        <PermissionDenied help={t('denied.notMember', { tenant: site.name })} />
        <div className="mx-auto max-w-md px-4"><LogoutButton /></div>
      </>
    )
  }
  const items: NavItem[] = [
    { href: '/app', label: t('nav.today'), icon: <CalendarCheck /> },
    { href: '/app/leads', label: t('nav.leads'), icon: <Contact /> },
    { href: '/app/leads/new', label: t('nav.add'), icon: <Plus />, primary: true },
    // Agents live in their visits, owners in their plots. The other one is in the menu.
    staff.membership.role === 'agent' ? { href: '/app/visits', label: t('nav.visits'), icon: <MapPinned /> } : { href: '/app/plots', label: t('nav.plots'), icon: <LandPlot /> },
    { href: '/app/profile', label: t('nav.menu'), icon: <Menu /> },
  ]
  return (
    <div className="pb-32 lg:pb-10 lg:pl-60">
      <StaffPhone member={staff.membership.id} lang={t.lang} />
      <main className="rise mx-auto max-w-3xl px-4 pt-6 lg:px-10 lg:pt-8"><QueuedLeads />{children}</main>
      <BottomNav items={items} label={t('nav.label')} brand={site.name} />
    </div>
  )
}
