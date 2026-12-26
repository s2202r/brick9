import { ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { PageTitle, PermissionDenied } from '@/components/ui/states'
import type { Role } from '@/lib/domain/types'
import { t, type MessageKey } from '@/lib/i18n'
import { staffPage } from '@/lib/server/access'
import { logout } from '@/lib/server/login'
import { getSite } from '@/lib/server/site'

export const metadata = { title: t('nav.menu') }

const all: Role[] = ['owner', 'manager', 'agent']
const items: [string, MessageKey, MessageKey | 'commission', Role[]][] = [
  ['/app/visits', 'nav.visits', 'menu.visits', ['owner', 'manager']],
  ['/app/plots', 'nav.plots', 'menu.plots', ['agent']],
  ['/app/deals', 'nav.deals', 'menu.deals', ['owner', 'manager']],
  ['/app/commission', 'commission.title', 'commission', ['owner', 'agent']],
  ['/app/agents', 'nav.agents', 'menu.agents', ['owner', 'manager']],
  ['/app/team', 'nav.team', 'menu.team', ['owner']],
  ['/app/settings/locations', 'nav.areas', 'menu.areas', ['owner']],
  ['/app/settings/slots', 'nav.slots', 'menu.slots', ['owner', 'manager']],
  ['/app/settings/rates', 'nav.rates', 'menu.rates', ['owner']],
  ['/app/install', 'nav.install', 'menu.install', all],
]

export default async function Profile({ params }: { params: Promise<{ site: string }> }) {
  const site = await getSite((await params).site)
  const staff = await staffPage(site)
  if (!staff) return <PermissionDenied />
  const { role } = staff.membership
  return (
    <>
      <PageTitle title={staff.membership.display_name} help={`${t(`role.${staff.membership.role}`)} · ${site.name}`} />
      <ul className="mb-6 divide-y divide-line border-y border-line">
        {items.filter((i) => i[3].includes(role)).map(([href, label, help]) => (
          <li key={href}>
            <Link href={href} className="flex min-h-16 items-center justify-between gap-4 py-3">
              <span className="leading-snug"><span className="block text-lg font-semibold">{t(label)}</span><span className="block text-ink-soft">{t(help === 'commission' ? (role === 'agent' ? 'menu.commissionAgent' : 'menu.commissionOwner') : help)}</span></span>
              <ChevronRight className="shrink-0 text-ink-soft" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
      <form action={logout}><Button type="submit" variant="secondary">{t('profile.logout')}</Button></form>
    </>
  )
}
