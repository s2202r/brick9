import Link from 'next/link'
import { VisitChip } from '@/components/visit/visit-chip'
import { Button } from '@/components/ui/button'
import { LiveRefresh } from '@/components/ui/live-refresh'
import { EmptyState, PageTitle, PermissionDenied } from '@/components/ui/states'
import { localDate, showDate } from '@/lib/domain/time'
import { showTime } from '@/lib/domain/visits'
import { getT, pageTitle } from '@/lib/server/lang'
import { staffPage } from '@/lib/server/access'
import { getSite } from '@/lib/server/site'
import { timeZoneOf } from '@/lib/server/time'

export const generateMetadata = pageTitle('nav.visits')

export default async function Visits({ params }: { params: Promise<{ site: string }> }) {
  const t = await getT()
  const site = await getSite((await params).site)
  const staff = await staffPage(site)
  if (!staff) return <PermissionDenied />
  const now = new Date()
  const zone = await timeZoneOf(site.tenantId)
  const today = localDate(now, zone)
  const since = localDate(new Date(now.getTime() - 30 * 86_400_000), zone)
  const [{ data, error }, team] = await Promise.all([
    staff.db.from('visits').select('id, visit_date, status, mode, agent_membership_id, leads(name), visit_slots(starts_at, ends_at), visit_plots(plots(code))').eq('tenant_id', site.tenantId).gte('visit_date', since).order('visit_date').limit(300),
    staff.db.from('memberships').select('id, display_name').eq('tenant_id', site.tenantId),
  ])
  if (error ?? team.error) throw new Error((error ?? team.error)!.message)
  const names = new Map(team.data!.map((m) => [m.id, m.display_name]))
  const rows = data!.toSorted((a, b) => (a.visit_date + a.visit_slots?.starts_at).localeCompare(b.visit_date + b.visit_slots?.starts_at))
  const over = (s: string) => ['completed', 'cancelled', 'no_show'].includes(s)
  const groups = [
    { key: 'visits.today' as const, list: rows.filter((v) => v.visit_date === today) },
    { key: 'visits.coming' as const, list: rows.filter((v) => v.visit_date > today && !over(v.status)) },
    { key: 'visits.past' as const, list: rows.filter((v) => v.visit_date < today || (v.visit_date > today && over(v.status))).toReversed() },
  ]
  return (
    <>
      <LiveRefresh />
      <PageTitle wide title={t('nav.visits')} />
      {rows.length === 0 && <EmptyState title={t('visits.empty')} help={t('visits.emptyHelp')} action={<Button asChild><Link href="/app/leads">{t('nav.leads')}</Link></Button>} />}
      {groups.filter((g) => g.list.length > 0).map((g) => (
        <section key={g.key} className="mb-7">
          <h2 className="text-xl font-bold">{t(g.key)}</h2>
          <ul className="mt-3 panel">
            {g.list.map((v) => (
              <li key={v.id}>
                <Link href={`/app/visits/${v.id}`} className="flex min-h-16 items-center gap-4 py-3">
                  <span className="tnum w-20 shrink-0 leading-snug font-bold">{showTime(v.visit_slots!.starts_at)}{v.visit_date !== today && <span className="block text-base font-normal text-ink-soft">{showDate(v.visit_date, t.lang).replace(/ \d{4}$/, '')}</span>}</span>
                  <span className="min-w-0 flex-1 leading-snug">
                    <span className="block font-semibold">{v.leads?.name}</span>
                    <span className="block text-ink-soft">{v.mode === 'video' ? t('visits.video') : v.visit_plots.map((p) => p.plots?.code.toUpperCase()).join(', ')}{staff.membership.role !== 'agent' && v.agent_membership_id && ` · ${names.get(v.agent_membership_id)}`}</span>
                  </span>
                  <VisitChip status={v.status} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  )
}
