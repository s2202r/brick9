import { Columns3, List } from 'lucide-react'
import Link from 'next/link'
import { LeadBoard } from '@/components/away/lead-board'
import { Button } from '@/components/ui/button'
import { Avatar } from '@/components/ui/avatar'
import { Chip } from '@/components/ui/chip'
import { LiveRefresh } from '@/components/ui/live-refresh'
import { EmptyState, PageTitle, PermissionDenied } from '@/components/ui/states'
import { STAGES, type Stage } from '@/lib/domain/leads'
import { daysUntil, showDateTime } from '@/lib/domain/time'
import { getT, pageTitle } from '@/lib/server/lang'
import { staffPage } from '@/lib/server/access'
import { getSite } from '@/lib/server/site'
import { timeZoneOf } from '@/lib/server/time'
import { cn } from '@/lib/utils'

export const generateMetadata = pageTitle('nav.leads')

const LIMIT = 300

export default async function Leads({ params, searchParams }: { params: Promise<{ site: string }>; searchParams: Promise<{ show?: string; view?: string }> }) {
  const t = await getT()
  const site = await getSite((await params).site)
  const staff = await staffPage(site)
  if (!staff) return <PermissionDenied />
  const isAgent = staff.membership.role === 'agent'
  const { show, view } = await searchParams
  const board = view === 'board'
  const [{ data, error }, team, zone] = await Promise.all([
    staff.db.from('leads').select('id, name, stage, phone_last3, owner_membership_id, brought_by_membership_id, claim_expires_at, next_follow_up_at, locations:interest_location_id(name_en, name_hi), plots!leads_tenant_id_interest_plot_id_fkey(code)')
      .eq('tenant_id', site.tenantId).order('last_activity_at', { ascending: false }).limit(LIMIT),
    staff.db.from('memberships').select('id, display_name').eq('tenant_id', site.tenantId),
    timeZoneOf(site.tenantId),
  ])
  if (error ?? team.error) throw new Error((error ?? team.error)!.message)
  const now = new Date()
  const names = new Map(team.data!.map((m) => [m.id, m.display_name]))
  const line = (l: (typeof data)[number]) => `${l.plots?.code.toUpperCase() ?? t.place(l.locations)} · •••${l.phone_last3}${!isAgent && l.owner_membership_id ? ` · ${names.get(l.owner_membership_id)}` : ''}`
  const open = (l: { stage: Stage }) => l.stage !== 'won' && l.stage !== 'lost'
  const filters = [
    { key: '', label: t(board ? 'leads.everything' : 'leads.all'), test: board ? () => true : open },
    ...(isAgent ? [] : [{ key: 'unassigned', label: t('leads.unassigned'), test: (l: (typeof data)[number]) => open(l) && !l.owner_membership_id }]),
    { key: 'call', label: t('leads.toCall'), test: (l: (typeof data)[number]) => open(l) && !!l.next_follow_up_at && new Date(l.next_follow_up_at) <= now },
    // The board shows the closed stages anyway.
    ...(board ? [] : [{ key: 'closed', label: t('leads.closed'), test: (l: { stage: Stage }) => !open(l) }]),
  ]
  const filter = filters.find((f) => f.key === show) ?? filters[0]!
  const shown = data!.filter(filter.test)
  const href = (key: string, asBoard: boolean) => { const q = new URLSearchParams({ ...(key && { show: key }), ...(asBoard && { view: 'board' }) }).toString(); return q ? `/app/leads?${q}` : '/app/leads' }
  const tab = (asBoard: boolean, label: string, Icon: typeof List) => <Link href={href(asBoard && filter.key === 'closed' ? '' : filter.key, asBoard)} aria-current={asBoard === board ? 'true' : undefined} className={cn('press inline-flex min-h-11 items-center gap-2 rounded-full px-4 font-semibold', asBoard === board && 'bg-ink text-ground')}><Icon className="size-5" aria-hidden />{label}</Link>

  return (
    <>
      <LiveRefresh />
      <PageTitle wide title={t('nav.leads')} action={data!.length > 0 && <div className="flex rounded-full border border-line bg-surface">{tab(false, t('leads.list'), List)}{tab(true, t('leads.board'), Columns3)}</div>} />
      {data!.length === 0 ? (
        <EmptyState title={t('leads.empty')} help={t(isAgent ? 'leads.emptyAgent' : 'leads.emptyStaff')} action={<Button asChild><Link href="/app/leads/new">{t('nav.add')}</Link></Button>} />
      ) : (
        <>
          <nav aria-label={t('leads.filter')} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2">
            {filters.map((f) => (
              <Link key={f.key} href={href(f.key, board)} aria-current={f === filter ? 'true' : undefined}
                className={cn('tnum inline-flex min-h-11 shrink-0 items-center gap-2 press rounded-full border px-4 font-semibold', f === filter ? 'border-ink bg-ink text-ground' : 'border-line bg-surface shadow-soft')}>
                {f.label} <span>{data!.filter(f.test).length}</span>
              </Link>
            ))}
          </nav>
          {board && <div className="mt-4"><LeadBoard leads={shown.map((l) => ({ id: l.id, name: l.name, stage: l.stage, unassigned: !l.owner_membership_id && open(l), late: !!l.next_follow_up_at && new Date(l.next_follow_up_at) <= now,
            followUp: l.next_follow_up_at && open(l) ? showDateTime(l.next_follow_up_at, zone, t.lang) : null, line: line(l) }))} /></div>}
          {!board && shown.length === 0 && <p className="py-8 text-ink-soft">{t('leads.noneHere')}</p>}
          {!board && STAGES.map((stage) => {
            const group = shown.filter((l) => l.stage === stage)
            return group.length > 0 && (
              <section key={stage} className="mt-6">
                <h2 className="tnum text-xl font-bold">{t(`stage.${stage}`)} <span className="font-medium text-ink-soft">{group.length}</span></h2>
                <ul className="mt-3 panel">
                  {group.map((l) => {
                    const late = l.next_follow_up_at && new Date(l.next_follow_up_at) <= now
                    const claim = l.claim_expires_at && open(l) ? daysUntil(l.claim_expires_at, now) : null
                    return (
                      <li key={l.id}>
                        <Link href={`/app/leads/${l.id}`} className="flex min-h-16 items-center gap-3 py-3">
                          <Avatar name={l.name} />
                          <span className="min-w-0 flex-1 leading-snug">
                            <span className="block text-lg font-semibold">{l.name}</span>
                            <span className="tnum block text-ink-soft">{line(l)}</span>
                          </span>
                          <span className="flex shrink-0 flex-col items-end gap-1">
                            {!l.owner_membership_id && <Chip tone="warning">{t('leads.unassigned')}</Chip>}
                            {l.next_follow_up_at && open(l) && <Chip tone={late ? 'danger' : 'neutral'}>{showDateTime(l.next_follow_up_at, zone, t.lang)}</Chip>}
                            {isAgent && claim !== null && claim <= 5 && <Chip tone="warning">{t('leads.claimLeft', { n: claim })}</Chip>}
                          </span>
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              </section>
            )
          })}
          {data!.length === LIMIT && <p className="mt-4 text-ink-soft">{t('leads.limitShown', { n: LIMIT })}</p>}
        </>
      )}
    </>
  )
}
