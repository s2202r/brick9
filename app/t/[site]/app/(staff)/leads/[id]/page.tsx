import Link from 'next/link'
import { notFound } from 'next/navigation'
import { z } from 'zod'
import { Field, SelectField, TextField } from '@/components/forms/field'
import { FormSheet } from '@/components/forms/form-sheet'
import { VisitChip } from '@/components/visit/visit-chip'
import { LeadStages } from '@/components/lead-stages'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { PageTitle, PermissionDenied } from '@/components/ui/states'
import { HAND_STAGES } from '@/lib/domain/leads'
import { fromRow, kindText } from '@/lib/domain/property'
import { formatRupees } from '@/lib/domain/money'
import { showTime } from '@/lib/domain/visits'
import { daysUntil, localDateTime, showDate, showDateTime } from '@/lib/domain/time'
import { getT, isMessageKey, pageTitle } from '@/lib/server/lang'
import { staffPage } from '@/lib/server/access'
import { createDeal } from '@/lib/server/deals'
import { assignLead, extendClaim, linkLeads, openDispute, resolveDispute, updateLead } from '@/lib/server/leads'
import { getSite } from '@/lib/server/site'
import { timeZoneOf } from '@/lib/server/time'
import { ContactButtons } from './contact-buttons'

export const generateMetadata = pageTitle('leads.one')

export default async function Lead({ params, searchParams }: { params: Promise<{ site: string; id: string }>; searchParams: Promise<{ found?: string }> }) {
  const t = await getT()
  const { site: segment, id } = await params
  const site = await getSite(segment)
  const staff = await staffPage(site)
  if (!staff) return <PermissionDenied />
  if (!z.uuid().safeParse(id).success) notFound()
  const { db, membership } = staff
  const [lead, contact, events, team, disputes, zone, visits, deals, plots, covers] = await Promise.all([
    db.from('leads').select('*, locations:interest_location_id(id, name_en, name_hi, level, parent:parent_id(id, name_en, name_hi)), plots!leads_tenant_id_interest_plot_id_fkey(id, code)').eq('tenant_id', site.tenantId).eq('id', id).maybeSingle(),
    db.from('lead_contacts').select('phone').eq('tenant_id', site.tenantId).eq('lead_id', id).maybeSingle(),
    db.from('lead_events').select('id, kind, detail, actor_membership_id, created_at').eq('tenant_id', site.tenantId).eq('lead_id', id).order('created_at', { ascending: false }).limit(200),
    db.from('memberships').select('id, display_name, role, status').eq('tenant_id', site.tenantId).order('display_name'),
    db.from('disputes').select('id, reason').eq('tenant_id', site.tenantId).eq('lead_id', id).is('resolved_at', null),
    timeZoneOf(site.tenantId),
    db.from('visits').select('id, visit_date, status, visit_slots(starts_at)').eq('tenant_id', site.tenantId).eq('lead_id', id).order('visit_date', { ascending: false }).limit(20),
    db.from('deals').select('id, price_paise, status').eq('tenant_id', site.tenantId).eq('lead_id', id).order('created_at', { ascending: false }),
    membership.role === 'agent' ? { data: [], error: null } : db.from('plots').select('id, code, price_paise, property_type, for_rent, name, bedrooms').eq('tenant_id', site.tenantId).neq('property_type', 'project').in('status', ['published', 'paused']).order('created_at', { ascending: false }).limit(200),
    db.from('membership_locations').select('membership_id, location_id').eq('tenant_id', site.tenantId),
  ])
  const failed = covers.error ?? visits.error ?? deals.error ?? plots.error ?? lead.error ?? contact.error ?? events.error ?? team.error ?? disputes.error
  if (failed) throw new Error(failed.message)
  const l = lead.data
  if (!l) notFound()
  const { found } = await searchParams
  const names = new Map(team.data!.map((m) => [m.id, m.display_name]))
  const isAgent = membership.role === 'agent'
  const isOwner = membership.role === 'owner'
  const brought = !!l.brought_by_membership_id && l.brought_by_membership_id === l.owner_membership_id
  const mayAssign = isOwner || (!isAgent && !brought)
  // Who covers the buyer's city stands first. Someone with no cities chosen covers them all.
  const city = l.locations?.level === 'city' ? l.locations : l.locations?.parent
  const covering = (member: string) => { const own = covers.data!.filter((c) => c.membership_id === member); return own.length === 0 || own.some((c) => c.location_id === city?.id) }
  const working = team.data!.filter((m) => m.status === 'active')
  const choices = (list: typeof working) => list.map((m) => <option key={m.id} value={m.id}>{m.display_name} ({t(`role.${m.role}`)})</option>)
  const [near, far] = [working.filter((m) => covering(m.id)), working.filter((m) => !covering(m.id))]
  const hidden = <input type="hidden" name="lead" value={l.id} />
  const stages = l.stage === 'won' ? (['won'] as const) : HAND_STAGES

  return (
    <>
      <PageTitle title={l.name} help={
        <span className="tnum flex flex-wrap items-center gap-2">
          {l.erased_at ? t('leads.erased') : (contact.data?.phone ?? `•••••••${l.phone_last3}`)}
          <Chip tone="accent">{t(`stage.${l.stage}`)}</Chip>
          <Chip>{l.brought_by_membership_id ? (isAgent ? t('lead.own') : t('leads.broughtBy', { name: names.get(l.brought_by_membership_id) ?? '' })) : t('leads.company')}</Chip>
        </span>
      } />
      {(found === 'yours' || found === 'exists') && <p role="status" className="mb-4 rounded-md bg-warning-soft px-4 py-3 font-medium text-warning">{t(`leads.found.${found}`)}</p>}
      <LeadStages stage={l.stage} label={t(`stage.${l.stage}`)} />
      {!l.erased_at && <ContactButtons lead={l.id} />}
      {l.messages_stopped_at && <p className="mt-3 rounded-md bg-warning-soft px-4 py-3 font-medium text-warning">{t('leads.stopped')}</p>}

      <dl className="mt-5 panel">
        {([
          [t('leads.interest'), l.plots ? <Link className="text-accent-text underline" href={`/app/plots/${l.plots.id}`}>{l.plots.code.toUpperCase()} · {t.place(l.locations)}</Link> : `${t.place(l.locations)}, ${t.place(l.locations?.parent)}`],
          [t('leads.followUp'), l.next_follow_up_at ? showDateTime(l.next_follow_up_at, zone, t.lang) : t('leads.none')],
          !isAgent && [t('leads.handledBy'), l.owner_membership_id ? names.get(l.owner_membership_id) : <Chip tone="warning">{t('leads.unassigned')}</Chip>],
          l.claim_expires_at && [t(isAgent ? 'leads.claim' : 'leads.claimAgent'), t('leads.claimLeft', { n: daysUntil(l.claim_expires_at, new Date()) })],
          l.lives_outside_state !== null && [t('leads.lives'), t(l.lives_outside_state ? 'leads.livesOutside' : 'leads.livesInside')],
          l.note && [t('leads.note'), <span key="n" className="whitespace-pre-line">{l.note}</span>],
          !isAgent && l.linked_lead_id && [t('leads.linked'), <Link key="l" className="text-accent-text underline" href={`/app/leads/${l.linked_lead_id}`}>{t('leads.openLinked')}</Link>],
        ] as (false | null | '' | [string, React.ReactNode])[]).filter((x) => !!x).map(([k, v]) => (
          <div key={k} className="flex justify-between gap-6 py-3"><dt className="shrink-0 text-ink-soft">{k}</dt><dd className="text-right font-medium">{v}</dd></div>
        ))}
      </dl>

      {l.stage !== 'lost' && <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <Button asChild variant="secondary"><Link href={`/app/visits/new?lead=${l.id}`}>{t('visits.book')}</Link></Button>
        {!isAgent && plots.data!.length > 0 && (
          <FormSheet title={t('deals.make')} trigger={<Button variant="secondary">{t('deals.make')}</Button>} action={createDeal} submit={t('deals.make')}>
            {hidden}
            <p className="text-ink-soft">{t('deals.warn')}</p>
            <SelectField label={t('plots.one')} name="plot" required defaultValue={plots.data!.some((p) => p.id === l.interest_plot_id) ? l.interest_plot_id! : ''}>
              <option value="" disabled>{t('common.choose')}</option>
              {plots.data!.map((p) => <option key={p.id} value={p.id}>{p.code.toUpperCase()} · {kindText(fromRow(p), t)} · {p.price_paise === null ? t('price.ask') : p.for_rent ? t('price.month', { price: formatRupees(p.price_paise) }) : formatRupees(p.price_paise)}</option>)}
            </SelectField>
            <Field label={t('deals.price')} name="price" type="number" inputMode="decimal" step="any" min="1" required hint={plots.data!.some((p) => p.for_rent) ? t('deals.priceRent') : undefined} />
            {isOwner && <>
              <SelectField label={t('deals.agent')} name="agent" defaultValue=""><option value="">{t('deals.agentAuto')}</option>{team.data!.filter((m) => m.role === 'agent').map((m) => <option key={m.id} value={m.id}>{m.display_name}</option>)}</SelectField>
              <Field label={t('deals.reasonAgent')} name="reason" maxLength={300} />
            </>}
          </FormSheet>
        )}
      </div>}
      {(visits.data!.length > 0 || deals.data!.length > 0) && (
        <ul className="mt-5 panel">
          {deals.data!.map((d) => <li key={d.id}><Link href={`/app/deals/${d.id}`} className="tnum flex min-h-14 items-center justify-between gap-3 py-2 font-semibold">{t('deals.one')} · {formatRupees(d.price_paise)}<Chip tone={d.status === 'active' ? 'success' : 'neutral'}>{t(`deals.${d.status as 'active'}`)}</Chip></Link></li>)}
          {visits.data!.map((v) => <li key={v.id}><Link href={`/app/visits/${v.id}`} className="tnum flex min-h-14 items-center justify-between gap-3 py-2 font-semibold">{t('visits.one')} · {showDate(v.visit_date, t.lang)}, {showTime(v.visit_slots!.starts_at)}<VisitChip status={v.status} /></Link></li>)}
        </ul>
      )}

      {disputes.data!.map((d) => (
        <div key={d.id} className="mt-4 rounded-lg bg-danger-soft px-4 py-4">
          <p className="font-semibold text-danger">{t('leads.disputeOpen')}</p>
          <p className="whitespace-pre-line">{d.reason}</p>
          {isOwner && (
            <FormSheet title={t('leads.resolve')} trigger={<Button className="mt-3" variant="secondary" size="sm">{t('leads.resolve')}</Button>} action={resolveDispute} submit={t('leads.resolve')}>
              <input type="hidden" name="dispute" value={d.id} />
              <TextField label={t('leads.decision')} name="resolution" required minLength={3} maxLength={500} />
            </FormSheet>
          )}
        </div>
      ))}

      {!l.erased_at && <div className="mt-5 flex flex-wrap gap-2">
        <FormSheet title={t('leads.update')} trigger={<Button variant="secondary">{t('leads.update')}</Button>} action={updateLead} submit={t('common.save')}>
          {hidden}
          <SelectField label={t('leads.stage')} name="stage" defaultValue={l.stage}>{stages.map((s) => <option key={s} value={s}>{t(`stage.${s}`)}</option>)}</SelectField>
          <Field label={t('leads.followUp')} name="follow_up" type="datetime-local" defaultValue={l.next_follow_up_at ? localDateTime(new Date(l.next_follow_up_at), zone) : ''} />
          <TextField label={t('leads.note')} name="note" maxLength={1000} defaultValue={l.note} />
        </FormSheet>
        {mayAssign && (
          <FormSheet title={t('leads.assign')} trigger={<Button variant="secondary">{t('leads.assign')}</Button>} action={assignLead} submit={t('common.save')}>
            {hidden}
            <SelectField label={t('leads.handledBy')} name="member" defaultValue={l.owner_membership_id ?? ''}>
              <option value="">{t('leads.nobody')}</option>
              {far.length === 0 || !city ? choices(working) : <><optgroup label={t('leads.covers', { city: t.place(city) })}>{choices(near)}</optgroup><optgroup label={t('leads.coversNot')}>{choices(far)}</optgroup></>}
            </SelectField>
            <Field label={t('leads.reason')} name="reason" maxLength={300} required={brought} hint={brought ? t('leads.reasonHelp', { name: names.get(l.brought_by_membership_id!) ?? '' }) : undefined} />
          </FormSheet>
        )}
        {isOwner && l.claim_expires_at && (
          <FormSheet title={t('leads.extend')} trigger={<Button variant="secondary">{t('leads.extend')}</Button>} action={extendClaim} submit={t('leads.extend')}>
            {hidden}<Field label={t('leads.extendDays')} name="days" type="number" inputMode="numeric" min={1} max={365} required defaultValue={15} />
          </FormSheet>
        )}
        {!isAgent && (
          <FormSheet title={t('leads.dispute')} trigger={<Button variant="secondary">{t('leads.dispute')}</Button>} action={openDispute} submit={t('leads.dispute')}>
            {hidden}<TextField label={t('leads.whatHappened')} name="reason" required minLength={3} maxLength={500} />
          </FormSheet>
        )}
        {isOwner && (
          <FormSheet title={t('leads.link')} trigger={<Button variant="secondary">{t('leads.link')}</Button>} action={linkLeads} submit={t('leads.link')}>
            {hidden}
            <p className="text-ink-soft">{t('leads.linkHelp')}</p>
            <Field label={t('leads.otherPhone')} name="phone" type="tel" inputMode="tel" required autoComplete="off" />
            <Field label={t('leads.reason')} name="reason" required minLength={3} maxLength={300} />
          </FormSheet>
        )}
      </div>}

      <section className="mt-8">
        <h2 className="text-xl font-bold">{t('leads.timeline')}</h2>
        <ol className="mt-2 border-l-2 border-line pl-5">
          {events.data!.map((e) => {
            const key = `event.${e.kind}`
            const detail = (e.detail ?? {}) as Record<string, string | null>
            const extra = e.kind === 'stage_changed' ? t(`stage.${detail.to as 'new'}`) : e.kind === 'assigned' && !isAgent ? [detail.to ? names.get(detail.to) : t('leads.nobody'), detail.reason].filter(Boolean).join(' · ') : e.kind === 'linked' ? detail.reason : ''
            return (
              <li key={e.id} className="relative pb-4 leading-snug before:absolute before:top-1.5 before:-left-[1.7rem] before:size-3 before:rounded-full before:border-2 before:border-accent before:bg-ground">
                <p className="font-medium">{isMessageKey(key) ? t(key) : e.kind}{extra && `: ${extra}`}</p>
                <p className="tnum text-base text-ink-soft">{showDateTime(e.created_at, zone, t.lang)}{e.actor_membership_id && names.has(e.actor_membership_id) && ` · ${names.get(e.actor_membership_id)}`}</p>
              </li>
            )
          })}
        </ol>
      </section>
    </>
  )
}
