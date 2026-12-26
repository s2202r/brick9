import { BellRing, ChartNoAxesColumn, ChartSpline, Download, LifeBuoy, MessageCircle, ShieldCheck, ChevronRight, Clock, Globe, Handshake, IndianRupee, LandPlot, Link2, MapPin, MapPinned, Palette, Percent, ReceiptIndianRupee, Smartphone, Ticket, Users, type LucideIcon } from 'lucide-react'
import Link from 'next/link'
import { LogoutButton } from '@/components/away/logout'
import { Avatar } from '@/components/ui/avatar'
import { ModeButton } from '@/components/ui/mode'
import { LanguagePicker } from '@/components/ui/language'
import { PermissionDenied } from '@/components/ui/states'
import type { Role } from '@/lib/domain/types'
import { type MessageKey } from '@/lib/i18n'
import { originOf, platformHost } from '@/lib/server/env'
import { getT, pageTitle } from '@/lib/server/lang'
import { staffPage } from '@/lib/server/access'
import { getSite } from '@/lib/server/site'

export const generateMetadata = pageTitle('nav.menu')

const all: Role[] = ['owner', 'manager', 'agent']
const items: [string, MessageKey, MessageKey | 'commission', Role[], LucideIcon][] = [
  ['/app/visits', 'nav.visits', 'menu.visits', ['owner', 'manager'], MapPinned],
  ['/app/plots', 'nav.plots', 'menu.plots', ['agent'], LandPlot],
  ['/app/deals', 'nav.deals', 'menu.deals', ['owner', 'manager'], Handshake],
  ['/app/commission', 'commission.title', 'commission', ['owner', 'agent'], IndianRupee],
  ['/app/reports', 'nav.reports', 'menu.reports', ['owner', 'manager'], ChartSpline],
  ['/app/agents', 'nav.agents', 'menu.agents', ['owner', 'manager'], ChartNoAxesColumn],
  ['/app/team', 'nav.team', 'menu.team', ['owner'], Users],
  ['/app/settings/locations', 'nav.areas', 'menu.areas', ['owner'], MapPin],
  ['/app/settings/slots', 'nav.slots', 'menu.slots', ['owner', 'manager'], Clock],
  ['/app/settings/rates', 'nav.rates', 'menu.rates', ['owner'], Percent],
  ['/app/settings/public-page', 'nav.website', 'menu.website', ['owner'], Globe],
  ['/app/settings/brand', 'nav.brand', 'menu.brand', ['owner'], Palette],
  ['/app/settings/domain', 'nav.domain', 'menu.domain', ['owner'], Link2],
  ['/app/settings/credits', 'nav.credits', 'menu.credits', ['owner'], Ticket],
  ['/app/settings/invoices', 'nav.invoices', 'menu.invoices', ['owner'], ReceiptIndianRupee],
  ['/app/settings/messages', 'nav.messages', 'menu.messages', ['owner', 'manager'], MessageCircle],
  ['/app/privacy-requests', 'nav.requests', 'menu.requests', ['owner'], ShieldCheck],
  ['/app/export', 'nav.export', 'menu.export', ['owner'], Download],
  ['/app/settings/support-access', 'nav.support', 'menu.support', ['owner'], LifeBuoy],
  ['/app/notifications', 'nav.notify', 'menu.notify', all, BellRing],
  ['/app/install', 'nav.install', 'menu.install', all, Smartphone],
]

export default async function Profile({ params }: { params: Promise<{ site: string }> }) {
  const t = await getT()
  const site = await getSite((await params).site)
  const staff = await staffPage(site)
  if (!staff) return <PermissionDenied />
  const { role } = staff.membership
  return (
    <>
      <div className="mb-6 flex items-center gap-4">
        <Avatar name={staff.membership.display_name} className="size-16 text-2xl" />
        <div className="min-w-0"><h1 className="text-[1.75rem] leading-tight font-extrabold">{staff.membership.display_name}</h1><p className="text-ink-soft">{t(`role.${staff.membership.role}`)} · {site.name}</p></div>
      </div>
      <ul className="mb-6 panel">
        {items.filter((i) => i[3].includes(role)).map(([href, label, help, , Icon]) => (
          <li key={href}>
            <Link href={href} className="flex min-h-16 items-center gap-4 py-3">
              <Icon className="size-6 shrink-0 text-accent-text" aria-hidden />
              <span className="min-w-0 flex-1 leading-snug"><span className="block text-lg font-semibold">{t(label)}</span><span className="block text-ink-soft">{t(help === 'commission' ? (role === 'agent' ? 'menu.commissionAgent' : 'menu.commissionOwner') : help)}</span></span>
              <ChevronRight className="shrink-0 text-ink-soft" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-3"><p className="text-ink-soft">{t('lang.help')}</p><span className="flex flex-wrap gap-2"><LanguagePicker /><ModeButton words /></span></div>
      <p className="mb-8"><a href={`${originOf(platformHost()!)}/policies/code-of-conduct`} className="inline-flex min-h-11 items-center font-medium text-accent-text underline underline-offset-4">{t('policy.staff')}</a></p>
      <LogoutButton />
    </>
  )
}
