import Link from 'next/link'
import { z } from 'zod'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { InstallCard } from '@/components/ui/install'
import { VisitChip } from '@/components/visit/visit-chip'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { EmptyState, PageTitle, PermissionDenied } from '@/components/ui/states'
import { formatRupees } from '@/lib/domain/money'
import { showTime } from '@/lib/domain/visits'
import { fromLocal, localDate, showDateTime } from '@/lib/domain/time'
import { isMessageKey, t } from '@/lib/i18n'
import { staffPage } from '@/lib/server/access'
import { readAlert } from '@/lib/server/leads'
import { getSite } from '@/lib/server/site'
import { timeZoneOf } from '@/lib/server/time'

export default async function Today({ params }: { params: Promise<{ site: string }> }) {
  const site = await getSite((await params).site)
  const staff = await staffPage(site)
  if (!staff) return <PermissionDenied />
  const { db, membership } = staff
  const isAgent = membership.role === 'agent'
  const zone = await timeZoneOf(site.tenantId)
  const now = new Date()
  const endOfDay = fromLocal(`${localDate(now, zone)}T23:59`, zone)!

  const followUps = db.from('leads').select('id, name, phone_last3, next_follow_up_at, locations:interest_location_id(name_en)').eq('tenant_id', site.tenantId)
    .not('stage', 'in', '(won,lost)').lte('next_follow_up_at', endOfDay.toISOString()).order('next_follow_up_at').limit(30)
  const [calls, alerts, unassigned, drafts, team, any, visits, money] = await Promise.all([
    // Owners see their own calls here; an agent's late calls reach them as alerts.
    followUps.eq('owner_membership_id', membership.id),
    db.from('alerts').select('id, kind, lead_id, actor_membership_id, created_at, leads(name)').eq('tenant_id', site.tenantId).is('read_at', null).order('created_at', { ascending: false }).limit(30),
    db.from('leads').select('id, name, source, created_at, locations:interest_location_id(name_en)').eq('tenant_id', site.tenantId).is('owner_membership_id', null).not('stage', 'in', '(won,lost)').order('created_at').limit(30),
    db.from('plots').select('id', { count: 'exact', head: true }).eq('tenant_id', site.tenantId).eq('status', 'draft'),
    db.from('memberships').select('id, display_name').eq('tenant_id', site.tenantId),
    db.from('leads').select('id').eq('tenant_id', site.tenantId).limit(1),
    db.from('visits').select('id, status, mode, agent_membership_id, leads(name), visit_slots(starts_at, ends_at), visit_plots(plots(code, locations(name_en)))').eq('tenant_id', site.tenantId).eq('visit_date', localDate(now, zone)).not('status', 'in', '(completed,cancelled,no_show)').limit(50),
    membership.role === 'owner' ? db.rpc('money_summary', { p_tenant: site.tenantId }) : { data: null, error: null },
  ])
  const failed = visits.error ?? money.error ?? calls.error ?? alerts.error ?? unassigned.error ?? drafts.error ?? team.error ?? any.error
  if (failed) throw new Error(failed.message)
  const names = new Map(team.data!.map((m) => [m.id, m.display_name]))
  const cash = z.object({ receivable: z.number(), payable: z.number(), rate_needed: z.number() }).nullable().parse(money.data)
  const owed = cash && (cash.receivable > 0 || cash.payable > 0 || cash.rate_needed > 0)
  // A running visit first, then by time.
  const day = visits.data!.toSorted((a, b) => Number(['started', 'checked_in'].includes(b.status)) - Number(['started', 'checked_in'].includes(a.status)) || a.visit_slots!.starts_at.localeCompare(b.visit_slots!.starts_at))
  const [next, ...later] = day
  const quiet = !next && !owed && calls.data!.length === 0 && alerts.data!.length === 0 && (isAgent || unassigned.data!.length === 0)

  return (
    <>
      <PageTitle title={t('today.title')} help={t('today.greeting', { name: membership.display_name })} />
      {quiet && (any.data!.length === 0
        ? <EmptyState title={t('leads.empty')} help={t(isAgent ? 'leads.emptyAgent' : 'leads.emptyStaff')} action={<Button asChild><Link href="/app/leads/new">{t('nav.add')}</Link></Button>} />
        : <EmptyState title={t('today.clear')} help={t('today.clearHelp')} action={<Button asChild variant="secondary"><Link href="/app/leads">{t('nav.leads')}</Link></Button>} />)}

      <InstallCard />
      {next && (
        <section className="mb-7 rounded-lg border-2 border-accent bg-surface p-4 lg:p-6">
          <h2 className="font-semibold text-accent-text">{t('today.next')}</h2>
          <p className="mt-1 flex flex-wrap items-baseline gap-x-3"><span className="tnum text-4xl leading-tight font-bold">{showTime(next.visit_slots!.starts_at)}</span><span className="text-xl font-semibold">{next.leads?.name}</span></p>
          <p className="mt-1 text-ink-soft">{next.visit_plots.map((p) => `${p.plots?.code.toUpperCase()} ${p.plots?.locations?.name_en}`).join(' · ')}{!isAgent && next.agent_membership_id && ` · ${names.get(next.agent_membership_id)}`}</p>
          <div className="mt-2"><VisitChip status={next.status} /></div>
          <Button asChild block size="lg" className="mt-4"><Link href={`/app/visits/${next.id}`}>{t('today.openVisit')}</Link></Button>
        </section>
      )}
      {later.length > 0 && (
        <section className="mb-7">
          <h2 className="text-xl font-bold">{t('today.later')}</h2>
          <ul className="mt-1 divide-y divide-line border-y border-line">
            {later.map((v) => <li key={v.id}><Link href={`/app/visits/${v.id}`} className="flex min-h-16 items-center gap-4 py-3"><span className="tnum w-20 shrink-0 font-bold">{showTime(v.visit_slots!.starts_at)}</span><span className="min-w-0 flex-1 font-semibold">{v.leads?.name}</span><VisitChip status={v.status} /></Link></li>)}
          </ul>
        </section>
      )}

      {alerts.data!.length > 0 && (
        <section>
          <h2 className="text-xl font-bold">{t('today.alerts')}</h2>
          <ul className="mt-1 divide-y divide-line border-y border-line">
            {alerts.data!.map((a) => {
              const key = `alert.${a.kind}`
              const text = isMessageKey(key) ? t(key, { lead: a.leads?.name ?? '', name: (a.actor_membership_id && names.get(a.actor_membership_id)) || '' }) : a.kind
              return (
                <li key={a.id} className="flex items-center gap-3 py-3">
                  <div className="min-w-0 flex-1 leading-snug">
                    <p className="font-medium">{a.lead_id ? <Link className="underline decoration-line-strong underline-offset-4" href={`/app/leads/${a.lead_id}`}>{text}</Link> : text}</p>
                    <p className="tnum text-base text-ink-soft">{showDateTime(a.created_at, zone)}</p>
                  </div>
                  <ActionForm action={readAlert}><input type="hidden" name="alert" value={a.id} /><SubmitButton variant="secondary" size="sm" aria-label={`${t('today.seen')}: ${text}`}>{t('today.seen')}</SubmitButton></ActionForm>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {!isAgent && unassigned.data!.length > 0 && (
        <section className="mt-7">
          <h2 className="tnum text-xl font-bold">{t('today.unassigned')} <span className="font-medium text-ink-soft">{unassigned.data!.length}</span></h2>
          <ul className="mt-1 divide-y divide-line border-y border-line">
            {unassigned.data!.map((l) => (
              <li key={l.id}>
                <Link href={`/app/leads/${l.id}`} className="flex min-h-16 items-center justify-between gap-3 py-3 leading-snug">
                  <span><span className="block text-lg font-semibold">{l.name}</span><span className="block text-ink-soft">{l.locations?.name_en} · {t(`source.${l.source}`)}</span></span>
                  <span className="font-medium text-accent-text">{t('leads.assign')}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {calls.data!.length > 0 && (
        <section className="mt-7">
          <h2 className="text-xl font-bold">{t('today.followUps')}</h2>
          <ul className="mt-1 divide-y divide-line border-y border-line">
            {calls.data!.map((l) => (
              <li key={l.id}>
                <Link href={`/app/leads/${l.id}`} className="flex min-h-16 items-center justify-between gap-3 py-3 leading-snug">
                  <span><span className="block text-lg font-semibold">{l.name}</span><span className="tnum block text-ink-soft">{l.locations?.name_en} · •••{l.phone_last3}</span></span>
                  <Chip tone={new Date(l.next_follow_up_at!) <= now ? 'danger' : 'neutral'}>{showDateTime(l.next_follow_up_at!, zone)}</Chip>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {owed && (
        <section className="mt-7">
          <h2 className="text-xl font-bold">{t('today.money')}</h2>
          <dl className="tnum mt-1 divide-y divide-line border-y border-line">
            <div><Link href="/app/deals" className="flex min-h-14 items-center justify-between gap-4 py-2"><dt>{t('today.receivable')}</dt><dd className="text-lg font-bold">{formatRupees(cash.receivable)}</dd></Link></div>
            <div><Link href="/app/commission" className="flex min-h-14 items-center justify-between gap-4 py-2"><dt>{t('today.payable')}</dt><dd className="text-lg font-bold">{formatRupees(cash.payable)}</dd></Link></div>
          </dl>
          {cash.rate_needed > 0 && <p className="mt-3 rounded-md bg-warning-soft px-4 py-3 font-medium text-warning">{t('today.rateNeeded', { n: cash.rate_needed })}</p>}
        </section>
      )}

      {!isAgent && (drafts.count ?? 0) > 0 && <p className="mt-7"><Link className="inline-flex min-h-11 items-center font-medium text-accent-text underline" href="/app/plots">{t('today.drafts', { n: drafts.count! })}</Link></p>}
    </>
  )
}
