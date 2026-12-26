import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { EmptyState, PageTitle, PermissionDenied } from '@/components/ui/states'
import { formatRupees } from '@/lib/domain/money'
import { t } from '@/lib/i18n'
import { staffPage } from '@/lib/server/access'
import { getSite } from '@/lib/server/site'

export const metadata = { title: t('nav.agents') }

export default async function Agents({ params }: { params: Promise<{ site: string }> }) {
  const site = await getSite((await params).site)
  const staff = await staffPage(site, ['owner', 'manager'])
  if (!staff) return <PermissionDenied />
  const isOwner = staff.membership.role === 'owner'
  const { data, error } = await staff.db.rpc('team_summary', { p_tenant: site.tenantId })
  if (error) throw new Error(error.message)
  return (
    <>
      <PageTitle title={t('nav.agents')} />
      {data.length === 0 && <EmptyState title={t('agents.empty')} help={t('team.help')} action={isOwner && <Button asChild><Link href="/app/team">{t('nav.team')}</Link></Button>} />}
      <ul className="divide-y divide-line border-y border-line">
        {data.map((a) => (
          <li key={a.membership_id} className="py-4">
            <p className="flex items-center gap-2 text-lg font-semibold">{a.display_name}{a.status === 'disabled' && <Chip tone="danger">{t('team.disabled')}</Chip>}</p>
            <dl className="tnum mt-2 grid grid-cols-3 gap-x-4 gap-y-3 sm:grid-cols-5">
              {([['agents.openLeads', a.open_leads], ['agents.late', a.late_follow_ups], ['agents.visits', a.visits_30d], ['agents.deals', a.deals]] as const).map(([k, n]) => (
                <div key={k}><dt className="text-base leading-tight text-ink-soft">{t(k)}</dt><dd className={k === 'agents.late' && n > 0 ? 'text-xl font-bold text-danger' : 'text-xl font-bold'}>{n}</dd></div>
              ))}
              {isOwner && <div className="col-span-2 sm:col-span-1"><dt className="text-base leading-tight text-ink-soft">{t('agents.owed')}</dt><dd className="text-xl font-bold">{formatRupees(a.owed_paise)}</dd></div>}
            </dl>
          </li>
        ))}
      </ul>
    </>
  )
}
