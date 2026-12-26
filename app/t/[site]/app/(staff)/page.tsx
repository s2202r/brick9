import Link from 'next/link'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { EmptyState, PageTitle, PermissionDenied } from '@/components/ui/states'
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
  const [calls, alerts, unassigned, drafts, team, any] = await Promise.all([
    // Owners see their own calls here; an agent's late calls reach them as alerts.
    followUps.eq('owner_membership_id', membership.id),
    db.from('alerts').select('id, kind, lead_id, actor_membership_id, created_at, leads(name)').eq('tenant_id', site.tenantId).is('read_at', null).order('created_at', { ascending: false }).limit(30),
    db.from('leads').select('id, name, source, created_at, locations:interest_location_id(name_en)').eq('tenant_id', site.tenantId).is('owner_membership_id', null).not('stage', 'in', '(won,lost)').order('created_at').limit(30),
    db.from('plots').select('id', { count: 'exact', head: true }).eq('tenant_id', site.tenantId).eq('status', 'draft'),
    db.from('memberships').select('id, display_name').eq('tenant_id', site.tenantId),
    db.from('leads').select('id').eq('tenant_id', site.tenantId).limit(1),
  ])
  const failed = calls.error ?? alerts.error ?? unassigned.error ?? drafts.error ?? team.error ?? any.error
  if (failed) throw new Error(failed.message)
  const names = new Map(team.data!.map((m) => [m.id, m.display_name]))
  const quiet = calls.data!.length === 0 && alerts.data!.length === 0 && (isAgent || unassigned.data!.length === 0)

  return (
    <>
      <PageTitle title={t('today.title')} help={t('today.greeting', { name: membership.display_name })} />
      {quiet && (any.data!.length === 0
        ? <EmptyState title={t('leads.empty')} help={t(isAgent ? 'leads.emptyAgent' : 'leads.emptyStaff')} action={<Button asChild><Link href="/app/leads/new">{t('nav.add')}</Link></Button>} />
        : <EmptyState title={t('today.clear')} help={t('today.clearHelp')} action={<Button asChild variant="secondary"><Link href="/app/leads">{t('nav.leads')}</Link></Button>} />)}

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

      {!isAgent && (drafts.count ?? 0) > 0 && <p className="mt-7"><Link className="inline-flex min-h-11 items-center font-medium text-accent-text underline" href="/app/plots">{t('today.drafts', { n: drafts.count! })}</Link></p>}
    </>
  )
}
