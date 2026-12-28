import { BellRing, Eye, Globe, Inbox, LandPlot, MapPinned, Phone, Plus, UserPlus, Wrench } from 'lucide-react'
import Link from 'next/link'
import { z } from 'zod'
import { Air } from '@/components/art/scene'
import { Skyline } from '@/components/art/skyline'
import { Town } from '@/components/art/town'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { SetupCard } from '@/components/away/setup-card'
import { AppCard } from '@/components/away/push'
import { VisitChip } from '@/components/visit/visit-chip'
import { Button } from '@/components/ui/button'
import { Avatar } from '@/components/ui/avatar'
import { Chip } from '@/components/ui/chip'
import { LiveRefresh } from '@/components/ui/live-refresh'
import { EmptyState, PermissionDenied } from '@/components/ui/states'
import { newsLink } from '@/lib/domain/messages'
import { formatPriceShort, formatRupees } from '@/lib/domain/money'
import { showTime } from '@/lib/domain/visits'
import { fromLocal, localDate, showDate, showDateTime } from '@/lib/domain/time'
import { webPush } from '@/lib/server/env'
import { getT, isMessageKey } from '@/lib/server/lang'
import { staffPage } from '@/lib/server/access'
import { readAlert } from '@/lib/server/leads'
import { getSite } from '@/lib/server/site'
import { timeZoneOf } from '@/lib/server/time'
import { EMPTY_CITY } from '@/lib/domain/property'
import { cn } from '@/lib/utils'

export default async function Today({ params }: { params: Promise<{ site: string }> }) {
  const t = await getT()
  const site = await getSite((await params).site)
  const staff = await staffPage(site)
  if (!staff) return <PermissionDenied />
  const { db, membership } = staff
  const isAgent = membership.role === 'agent'
  const zone = await timeZoneOf(site.tenantId)
  const push = webPush()
  const now = new Date()
  const endOfDay = fromLocal(`${localDate(now, zone)}T23:59`, zone)!

  const followUps = db.from('leads').select('id, name, phone_last3, next_follow_up_at, locations:interest_location_id(name_en, name_hi)').eq('tenant_id', site.tenantId)
    .not('stage', 'in', '(won,lost)').lte('next_follow_up_at', endOfDay.toISOString()).order('next_follow_up_at').limit(30)
  const [calls, alerts, unassigned, drafts, team, any, visits, money, live, asked] = await Promise.all([
    // Owners see their own calls here; an agent's late calls reach them as alerts.
    followUps.eq('owner_membership_id', membership.id),
    db.from('alerts').select('id, kind, lead_id, visit_id, actor_membership_id, created_at, leads(name)').eq('tenant_id', site.tenantId).is('read_at', null).order('created_at', { ascending: false }).limit(30),
    db.from('leads').select('id, name, source, created_at, locations:interest_location_id(name_en, name_hi)').eq('tenant_id', site.tenantId).is('owner_membership_id', null).not('stage', 'in', '(won,lost)').order('created_at').limit(30),
    db.from('plots').select('id', { count: 'exact', head: true }).eq('tenant_id', site.tenantId).eq('status', 'draft'),
    db.from('memberships').select('id, display_name').eq('tenant_id', site.tenantId),
    db.from('leads').select('id').eq('tenant_id', site.tenantId).limit(1),
    db.from('visits').select('id, status, mode, agent_membership_id, leads(name), visit_slots(starts_at, ends_at), visit_plots(plots(code, locations(name_en, name_hi)))').eq('tenant_id', site.tenantId).eq('visit_date', localDate(now, zone)).not('status', 'in', '(completed,cancelled,no_show)').limit(50),
    membership.role === 'owner' ? db.rpc('money_summary', { p_tenant: site.tenantId }) : { data: null, error: null },
    db.from('plots').select('id, code, name, property_type, price_paise', { count: 'exact' }).eq('tenant_id', site.tenantId).eq('status', 'published').order('published_at', { ascending: false }).limit(6),
    db.from('enquiries').select('id', { count: 'exact', head: true }).eq('tenant_id', site.tenantId).eq('status', 'open'),
  ])
  const failed = visits.error ?? money.error ?? calls.error ?? alerts.error ?? unassigned.error ?? drafts.error ?? team.error ?? any.error ?? live.error ?? asked.error
  if (failed) throw new Error(failed.message)
  const names = new Map(team.data!.map((m) => [m.id, m.display_name]))
  const cash = z.object({ receivable: z.number(), payable: z.number(), rate_needed: z.number() }).nullable().parse(money.data)
  const owed = cash && (cash.receivable > 0 || cash.payable > 0 || cash.rate_needed > 0)
  // A running visit first, then by time.
  const day = visits.data!.toSorted((a, b) => Number(['started', 'checked_in'].includes(b.status)) - Number(['started', 'checked_in'].includes(a.status)) || a.visit_slots!.starts_at.localeCompare(b.visit_slots!.starts_at))
  const [next, ...later] = day
  const quiet = site.status !== 'onboarding' && !next && !owed && calls.data!.length === 0 && alerts.data!.length === 0 && (isAgent || unassigned.data!.length === 0)

  const words = { lakh: t('unit.lakh'), crore: t('unit.crore') }
  const models = live.data!.map((p) => ({ key: p.id, type: p.property_type, title: p.name ?? (p.price_paise === null ? p.code.toUpperCase() : formatPriceShort(p.price_paise, words)), detail: `${p.code.toUpperCase()} · ${t(`type.${p.property_type}`)}`, href: `/app/plots/${p.id}` }))
  type Quick = readonly [string, string, typeof Plus]
  const quick: Quick[] = [
    ['/app/leads/new', t('nav.add'), Plus], site.sells ? ['/app/plots/new', t('plots.add'), LandPlot] : isAgent ? ['/app/care', t('nav.care'), Eye] : ['/app/services', t('nav.services'), Wrench],
    ...(membership.role === 'owner' ? [['/app/team', t('nav.team'), UserPlus], ['/app/settings/public-page', t('nav.website'), Globe]] as Quick[] : site.sells ? [['/app/visits', t('nav.visits'), MapPinned]] as Quick[] : []),
  ]

  return (
    <>
      <LiveRefresh />
      {/* The day at a glance, beside what is on the website right now. */}
      <Air part="home" className="wide-page card lit sky relative isolate mb-6 flex min-h-[24rem] flex-col overflow-hidden rounded-xl text-on-night lg:mb-8 lg:min-h-[29rem] lg:justify-center">
        <Skyline name={site.name} part="home" className="town-wait absolute inset-x-0 bottom-0 h-56 w-full overflow-visible lg:h-80" />
        <Town wideOnly backed items={models.length > 0 ? models : EMPTY_CITY} words={models.length > 0 ? { label: t('city.label'), pause: t('city.pause'), play: t('city.play') } : undefined} className="absolute inset-0" />
        <div aria-hidden className="sky-veil pointer-events-none absolute inset-0" />
        <div data-town-avoid className="pointer-events-none relative z-10 flex flex-col justify-center p-5 lg:max-w-[27rem] lg:p-9 [&_a]:pointer-events-auto">
          <p className="tnum text-on-night-soft">{showDate(localDate(now, zone), t.lang)}</p>
          <h1 className="mt-1 text-[1.5rem] leading-[1.08] font-extrabold lg:text-5xl">{t('today.greeting', { name: membership.display_name })}</h1>
          {site.sells && <p className="tnum mt-3 flex flex-wrap gap-x-5 gap-y-1 text-lg text-on-night-soft"><Link href="/app/plots" className="inline-flex min-h-11 items-center gap-2 underline decoration-line-strong underline-offset-4"><b className="wide text-2xl text-on-night">{live.count ?? 0}</b>{t('today.live')}</Link>{!isAgent && (drafts.count ?? 0) > 0 && <Link href="/app/plots" className="inline-flex min-h-11 items-center gap-2 underline decoration-line-strong underline-offset-4"><b className="wide text-2xl text-on-night">{drafts.count}</b>{t('today.draft')}</Link>}</p>}
          <ul className="mt-4 grid grid-cols-2 gap-2.5">
            {quick.map(([href, label, Icon], i) => <li key={href}><Link href={href} className={cn('press flex h-full min-h-14 items-center gap-3 rounded-md border px-3.5 leading-tight font-semibold', i === 0 ? 'border-accent bg-accent text-on-accent' : 'border-line-strong bg-surface text-ink')}><Icon className="size-5 shrink-0" aria-hidden />{label}</Link></li>)}
          </ul>
        </div>
        <div data-town-gap className="pointer-events-none min-h-[5rem] flex-1 lg:absolute lg:inset-0" />
      </Air>
      <AppCard publicKey={push?.publicKey ?? null} />
      {membership.role === 'owner' && site.status === 'onboarding' && <SetupCard staff={staff} />}
      {any.data!.length > 0 && (
        <ul className="mb-6 grid grid-cols-3 gap-2.5 lg:gap-5">
          {([
            !site.sells && !isAgent ? (['/app/enquiries', t('nav.enquiries'), asked.count ?? 0, <Inbox key="i" />, (asked.count ?? 0) > 0] as const) : (['/app/visits', t('nav.visits'), day.length, <MapPinned key="i" />, false] as const),
            ['/app/leads?show=call', t('today.calls'), calls.data!.length, <Phone key="i" />, calls.data!.some((l) => new Date(l.next_follow_up_at!) <= now)],
            ['#alerts', t('today.alerts'), alerts.data!.length, <BellRing key="i" />, alerts.data!.length > 0],
          ] as const).map(([href, label, n, icon, urgent]) => (
            <li key={href}>
              <Link href={href} className="stat press flex h-full flex-col justify-between gap-3 p-3.5 lg:p-5">
                <span className={cn('grid size-9 place-items-center rounded-sm [&_svg]:size-5', urgent ? 'bg-accent text-on-accent' : 'bg-accent-soft text-accent-text')} aria-hidden>{icon}</span>
                <span><span className="tnum wide block text-3xl leading-none font-extrabold">{n}</span><span className="mt-1 block text-base leading-tight text-ink-soft">{label}</span></span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {quiet && (any.data!.length === 0
        ? <EmptyState title={t('leads.empty')} help={t(isAgent ? 'leads.emptyAgent' : 'leads.emptyStaff')} action={<Button asChild><Link href="/app/leads/new">{t('nav.add')}</Link></Button>} />
        : <EmptyState title={t('today.clear')} help={t('today.clearHelp')} action={<Button asChild variant="secondary"><Link href="/app/leads">{t('nav.leads')}</Link></Button>} />)}

      {next && (
        <section className="survey mb-7 rounded-xl bg-accent p-5 text-on-accent shadow-lift lg:p-7">
          <div className="flex items-center justify-between gap-3"><h2 className="font-semibold">{t('today.next')}</h2><VisitChip status={next.status} /></div>
          <p className="tnum wide mt-3 text-5xl leading-none font-extrabold">{showTime(next.visit_slots!.starts_at)}</p>
          <p className="mt-3 text-2xl leading-tight font-bold">{next.leads?.name}</p>
          <p className="mt-1">{next.visit_plots.map((p) => `${p.plots?.code.toUpperCase()} ${t.place(p.plots?.locations)}`).join(' · ')}{!isAgent && next.agent_membership_id && ` · ${names.get(next.agent_membership_id)}`}</p>
          <Button asChild block size="lg" variant="inverse" className="mt-5"><Link href={`/app/visits/${next.id}`}>{t('today.openVisit')}</Link></Button>
        </section>
      )}
      {later.length > 0 && (
        <section className="mb-7">
          <h2 className="text-xl font-bold">{t('today.later')}</h2>
          <ul className="mt-3 panel">
            {later.map((v) => <li key={v.id}><Link href={`/app/visits/${v.id}`} className="flex min-h-16 items-center gap-4 py-3"><span className="tnum w-20 shrink-0 font-bold">{showTime(v.visit_slots!.starts_at)}</span><span className="min-w-0 flex-1 font-semibold">{v.leads?.name}</span><VisitChip status={v.status} /></Link></li>)}
          </ul>
        </section>
      )}

      <div className="grid items-start gap-x-8 lg:grid-cols-2 [&>*]:mt-7">
      {alerts.data!.length > 0 && (
        <section id="alerts" className="scroll-mt-4">
          <h2 className="text-xl font-bold">{t('today.alerts')}</h2>
          <ul className="mt-3 panel">
            {alerts.data!.map((a) => {
              const key = `alert.${a.kind}`
              const text = isMessageKey(key) ? t(key, { lead: a.leads?.name ?? '', name: (a.actor_membership_id && names.get(a.actor_membership_id)) || '' }) : a.kind
              const to = newsLink(a.kind, a.lead_id, a.visit_id)
              return (
                <li key={a.id} className="flex items-center gap-3 py-3">
                  <div className="min-w-0 flex-1 leading-snug">
                    <p className="font-medium">{to === '/app' ? text : <Link className="underline decoration-line-strong underline-offset-4" href={to}>{text}</Link>}</p>
                    <p className="tnum text-base text-ink-soft">{showDateTime(a.created_at, zone, t.lang)}</p>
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
          <ul className="mt-3 panel">
            {unassigned.data!.map((l) => (
              <li key={l.id}>
                <Link href={`/app/leads/${l.id}`} className="flex min-h-16 items-center gap-3 py-3 leading-snug">
                  <Avatar name={l.name} />
                  <span className="min-w-0 flex-1"><span className="block text-lg font-semibold">{l.name}</span><span className="block text-ink-soft">{t.place(l.locations)} · {t(`source.${l.source}`)}</span></span>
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
          <ul className="mt-3 panel">
            {calls.data!.map((l) => (
              <li key={l.id}>
                <Link href={`/app/leads/${l.id}`} className="flex min-h-16 items-center gap-3 py-3 leading-snug">
                  <Avatar name={l.name} />
                  <span className="min-w-0 flex-1"><span className="block text-lg font-semibold">{l.name}</span><span className="tnum block text-ink-soft">{t.place(l.locations)} · •••{l.phone_last3}</span></span>
                  <Chip tone={new Date(l.next_follow_up_at!) <= now ? 'danger' : 'neutral'}>{showDateTime(l.next_follow_up_at!, zone, t.lang)}</Chip>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {owed && (
        <section className="mt-7">
          <h2 className="text-xl font-bold">{t('today.money')}</h2>
          <dl className="tnum mt-3 panel">
            <div><Link href="/app/deals" className="flex min-h-14 items-center justify-between gap-4 py-2"><dt>{t('today.receivable')}</dt><dd className="text-lg font-bold">{formatRupees(cash.receivable)}</dd></Link></div>
            <div><Link href="/app/commission" className="flex min-h-14 items-center justify-between gap-4 py-2"><dt>{t('today.payable')}</dt><dd className="text-lg font-bold">{formatRupees(cash.payable)}</dd></Link></div>
          </dl>
          {cash.rate_needed > 0 && <p className="mt-3 rounded-md bg-warning-soft px-4 py-3 font-medium text-warning">{t('today.rateNeeded', { n: cash.rate_needed })}</p>}
        </section>
      )}

      </div>
    </>
  )
}
