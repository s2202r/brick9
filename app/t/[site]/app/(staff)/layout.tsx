import { CalendarCheck, Contact, ExternalLink, Eye, LandPlot, MapPinned, Menu, Plus, Wrench } from 'lucide-react'
import Link from 'next/link'
import { LogoutButton } from '@/components/away/logout'
import { Tilt } from '@/components/ui/tilt'
import { Air } from '@/components/art/scene'
import { Skyline } from '@/components/art/skyline'
import { QueuedLeads } from '@/components/away/queued-leads'
import { menuFor } from '@/components/away/staff-menu'
import { StaffPhone } from '@/components/away/staff-phone'
import { Avatar } from '@/components/ui/avatar'
import { BottomNav, type NavItem } from '@/components/ui/bottom-nav'
import { BrandMark } from '@/components/ui/brand-mark'
import { LanguagePicker } from '@/components/ui/language'
import { ModeButton } from '@/components/ui/mode'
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
  let suspended: string | null = null
  if (site.status === 'suspended') suspended = (await staff.db.from('tenants').select('suspended_reason').eq('id', site.tenantId).maybeSingle()).data?.suspended_reason ?? ''
  const items: NavItem[] = [
    { href: '/app', label: t('nav.today'), icon: <CalendarCheck /> },
    { href: '/app/leads', label: t('nav.leads'), icon: <Contact /> },
    { href: '/app/leads/new', label: t('nav.add'), icon: <Plus />, primary: true },
    // Agents live in their visits, owners in their plots. The other one is in the menu.
    !site.sells ? (staff.membership.role === 'agent' ? { href: '/app/care', label: t('nav.care'), icon: <Eye /> } : { href: '/app/services', label: t('bar.services'), icon: <Wrench /> }) : staff.membership.role === 'agent' ? { href: '/app/visits', label: t('nav.visits'), icon: <MapPinned /> } : { href: '/app/plots', label: t('nav.plots'), icon: <LandPlot /> },
    { href: '/app/profile', label: t('nav.menu'), icon: <Menu /> },
  ]
  return (
    <div className="pb-32 lg:pb-10 lg:pl-68">
      <StaffPhone member={staff.membership.id} lang={t.lang} />
      <Tilt />
      <header className="dusk sticky top-0 z-20 lg:hidden print:hidden"><Air part="head" as="div" className="sky skyline-veil relative isolate overflow-hidden border-b border-line shadow-soft"><Skyline name={site.name} className="absolute inset-x-0 bottom-0 -z-20 h-full w-full" />
        <div className="flex min-h-14 items-center justify-between gap-3 px-4">
          <Link href="/app" className="wide inline-flex min-h-11 min-w-0 items-center text-lg leading-tight font-extrabold">{site.logoPath && !site.showName ? <img src="/media/logo/480" alt={site.name} className="h-9 w-auto max-w-40 object-contain" /> : <span className="line-clamp-1">{site.name}</span>}</Link>
          <LanguagePicker compact className="ml-auto" />
          <Link href="/app/profile" aria-label={staff.membership.display_name} className="grid size-11 shrink-0 place-items-center"><Avatar name={staff.membership.display_name} /></Link>
        </div></Air>
      </header>
      <main className="rise mx-auto max-w-3xl px-4 pt-6 has-[.wide-page]:max-w-7xl lg:px-10 lg:pt-10"><QueuedLeads />
        {suspended !== null && (
          <div role="status" className="mb-6 rounded-lg bg-danger-soft px-4 py-4 text-danger print:hidden">
            <p className="text-lg font-bold">{t('suspended.title')}</p>
            <p className="mt-1">{t('suspended.help')}{suspended && ` ${t('suspended.reason', { reason: suspended })}`}</p>
            {staff.membership.role === 'owner' && <Link href="/app/export" className="mt-2 inline-flex min-h-11 items-center font-semibold underline underline-offset-4">{t('nav.export')}</Link>}
          </div>
        )}
        {children}</main>
      <BottomNav items={items} label={t('nav.label')}
        brand={<Link href="/app" className="flex items-center"><BrandMark small logo={site.logoPath && '/media/logo/480'} name={site.name} tagline={site.tagline} showName={site.showName} /></Link>}
        groups={menuFor(staff.membership.role, site.sells !== null).map((g) => ({ title: t(g.title), items: g.items.filter((i) => !items.some((x) => x.href === i.href)).map((i) => ({ href: i.href, label: t(i.label), icon: <i.Icon aria-hidden /> })) }))}
        foot={<div className="space-y-2"><LanguagePicker className="w-full justify-start" /><div className="flex items-center gap-2"><a href="/" target="_blank" rel="noreferrer" className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-md px-3 font-semibold text-accent-text hover:bg-sunken"><ExternalLink className="size-5 shrink-0" aria-hidden />{t('page.open')}</a><ModeButton /></div></div>} />
    </div>
  )
}
