import { MapPin } from 'lucide-react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { z } from 'zod'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { SelectField, TextField } from '@/components/forms/field'
import { FormSheet } from '@/components/forms/form-sheet'
import { PlotOutline } from '@/components/plot/plot-outline'
import { MessageLine } from '@/components/visit/message-line'
import { BuyerLink } from '@/components/visit/link-sheet'
import { CheckInButton, LiveLocation, StartVisit } from '@/components/visit/live-visit'
import { VisitChip } from '@/components/visit/visit-chip'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { PageTitle, PermissionDenied } from '@/components/ui/states'
import { directionsUrl } from '@/lib/domain/maps'
import { localDate, showDate, showDateTime } from '@/lib/domain/time'
import { showTime, visitCanMove } from '@/lib/domain/visits'
import { whatsappApp } from '@/lib/server/integrations'
import { fromRow, kindText } from '@/lib/domain/property'
import { getT, pageTitle } from '@/lib/server/lang'
import { staffPage } from '@/lib/server/access'
import { getSite } from '@/lib/server/site'
import { timeZoneOf } from '@/lib/server/time'
import { closeVisit, completeVisit, overrideCheckIn } from '@/lib/server/visits'
import { ContactButtons } from '../../leads/[id]/contact-buttons'

export const generateMetadata = pageTitle('visits.one')

export default async function Visit({ params }: { params: Promise<{ site: string; id: string }> }) {
  const t = await getT()
  const { site: segment, id } = await params
  const site = await getSite(segment)
  const staff = await staffPage(site)
  if (!staff) return <PermissionDenied />
  if (!z.uuid().safeParse(id).success) notFound()
  const { db, membership } = staff
  const { data: v, error } = await db.from('visits')
    .select('*, leads(id, name, stage, erased_at), visit_slots(starts_at, ends_at), visit_plots(position, seen_before, checked_in_at, override_reason, plots(id, code, property_type, for_rent, name, bedrooms, size_entered, land_units(name_en, name_hi), locations(name_en, name_hi)))')
    .eq('tenant_id', site.tenantId).eq('id', id).maybeSingle()
  if (error) throw new Error(error.message)
  if (!v) notFound()
  const plots = v.visit_plots.toSorted((a, b) => a.position - b.position)
  const isAgent = membership.role === 'agent'
  const [places, link, agent, zone, number, message] = await Promise.all([
    // The database returns a row here only once this person may see it.
    db.from('plot_locations').select('plot_id, lat, lng').eq('tenant_id', site.tenantId).in('plot_id', plots.map((p) => p.plots!.id)),
    db.from('visit_confirmations').select('opened_at, confirmed_at, flagged').eq('tenant_id', site.tenantId).eq('visit_id', id).is('revoked_at', null).order('created_at', { ascending: false }).limit(1).maybeSingle(),
    v.agent_membership_id ? db.from('memberships').select('display_name').eq('id', v.agent_membership_id).maybeSingle() : { data: null, error: null },
    timeZoneOf(site.tenantId),
    db.from('tenant_whatsapp').select('display_phone').eq('tenant_id', site.tenantId).eq('is_active', true).maybeSingle(),
    db.from('message_outbox').select('kind, status, updated_at').eq('tenant_id', site.tenantId).eq('visit_id', id).eq('channel', 'whatsapp').neq('status', 'cancelled').order('created_at', { ascending: false }).limit(1).maybeSingle(),
  ])
  const failed = places.error ?? link.error ?? agent.error ?? number.error ?? message.error
  if (failed) throw new Error(failed.message)
  const today = localDate(new Date(), zone)
  const may = (to: Parameters<typeof visitCanMove>[1]) => visitCanMove(v.status, to, v.mode)
  const running = v.status === 'started' || v.status === 'checked_in'
  const seen = plots.some((p) => p.seen_before)
  const missed = plots.filter((p) => !p.checked_in_at).map((p) => p.plots!.code.toUpperCase())
  const hidden = <input type="hidden" name="visit" value={v.id} />

  return (
    <>
      <PageTitle title={v.leads!.name} help={<span className="tnum flex flex-wrap items-center gap-2">{showDate(v.visit_date, t.lang)}, {showTime(v.visit_slots!.starts_at)} – {showTime(v.visit_slots!.ends_at)}<VisitChip status={v.status} />{v.mode === 'video' && <Chip>{t('visits.video')}</Chip>}{!isAgent && agent.data && <Chip>{agent.data.display_name}</Chip>}</span>} />

      <div className="space-y-4">
        {running && v.mode === 'on_site' && v.agent_membership_id === membership.id && <LiveLocation visit={v.id} />}
        {seen && <div className="rounded-md bg-warning-soft px-4 py-3 text-warning"><p className="font-semibold">{t('visits.seenBefore')}</p><p>{t('visits.seenHelp')}</p></div>}
        {link.data?.flagged && <p className="rounded-md bg-danger-soft px-4 py-3 font-medium text-danger">{t('visits.flagged')}</p>}
        {v.status === 'awaiting_buyer' && !seen && <p className="rounded-md bg-sunken px-4 py-3">{t(link.data?.opened_at ? 'visits.linkOpened' : 'visits.waiting')}</p>}
        {link.data?.confirmed_at && <p className="text-ink-soft">{t('visits.agreedAt', { time: showDateTime(link.data.confirmed_at, zone, t.lang) })}</p>}
        {message.data && <MessageLine kind={message.data.kind} status={message.data.status} time={showDateTime(message.data.updated_at, zone, t.lang)} t={t} />}
        {v.cancel_reason && <p className="rounded-md bg-sunken px-4 py-3">{t('visits.reasonShown', { reason: v.cancel_reason })}</p>}

        {(may('awaiting_buyer') || v.status === 'awaiting_buyer') && !(seen && isAgent) && <BuyerLink visit={v.id} again={v.status === 'awaiting_buyer'} automatic={number.data !== null && (await whatsappApp()) !== null} />}
        {may('started') && (v.visit_date === today ? <StartVisit visit={v.id} video={v.mode === 'video'} /> : <p className="rounded-md bg-sunken px-4 py-3 font-medium">{t('visits.notToday', { date: showDate(v.visit_date, t.lang) })}</p>)}
        {!['cancelled', 'no_show', 'completed'].includes(v.status) && <ContactButtons lead={v.leads!.id} quiet />}
      </div>

      <section className="mt-7">
        <h2 className="text-xl font-bold">{t('visits.plots')}</h2>
        <ul className="mt-3 panel">
          {plots.map((p) => {
            const plot = p.plots!
            const place = places.data!.find((x) => x.plot_id === plot.id)
            return (
              <li key={plot.id} className="py-4">
                <div className="flex items-center gap-4">
                  <PlotOutline state={p.checked_in_at ? 'done' : running ? 'selected' : 'empty'} label={plot.property_type === 'plot' && plot.size_entered < 10_000 ? String(Math.round(plot.size_entered)) : undefined} />
                  <div className="min-w-0 flex-1 leading-snug">
                    <p className="font-semibold"><Link href={`/app/plots/${plot.id}`}>{plot.code.toUpperCase()}</Link> {p.seen_before && <Chip tone="warning">{t('visits.seenBefore')}</Chip>}</p>
                    <p className="tnum text-ink-soft">{kindText(fromRow(plot), t)} · {plot.size_entered.toLocaleString('en-IN')} {t.place(plot.land_units)} · {t.place(plot.locations)}</p>
                    {p.checked_in_at && <p className="font-medium text-success">{p.override_reason ? t('visits.overridden', { reason: p.override_reason }) : t('visits.arrived', { time: showDateTime(p.checked_in_at, zone, t.lang) })}</p>}
                    {!place && isAgent && v.mode === 'on_site' && !['completed', 'cancelled', 'no_show'].includes(v.status) && !may('started') && !running && <p className="text-ink-soft">{t('visits.hiddenPlace')}</p>}
                  </div>
                </div>
                <div className="mt-3 grid gap-2 empty:hidden">
                  {running && v.mode === 'on_site' && !p.checked_in_at && <CheckInButton visit={v.id} plot={plot.id} code={plot.code.toUpperCase()} />}
                  {place && v.mode === 'on_site' && <Button asChild variant="secondary" block><a href={directionsUrl(place.lat, place.lng)} target="_blank" rel="noreferrer"><MapPin />{t('visits.directions')}</a></Button>}
                  {running && v.mode === 'on_site' && !p.checked_in_at && membership.role === 'owner' && (
                    <FormSheet title={t('visits.override')} trigger={<Button variant="quiet" block>{t('visits.override')}</Button>} action={overrideCheckIn} submit={t('visits.override')}>
                      {hidden}<input type="hidden" name="plot" value={plot.id} /><TextField label={t('leads.reason')} name="reason" required minLength={3} maxLength={300} />
                    </FormSheet>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      </section>

      <div className="mt-6 space-y-3">
        {may('completed') && <ActionForm action={completeVisit} confirm={v.mode === 'on_site' && missed.length > 0 ? t('visits.missed', { list: missed.join(', ') }) : undefined}>{hidden}<SubmitButton block size="lg">{t('visits.finish')}</SubmitButton></ActionForm>}
        {(may('requested') || v.status === 'requested') && !(seen && isAgent) && <Button asChild variant="secondary" block><Link href={`/app/visits/new?visit=${v.id}`}>{t('visits.move')}</Link></Button>}
        {may('cancelled') && (
          <FormSheet title={t('visits.close')} trigger={<Button variant="quiet" block>{t('visits.close')}</Button>} action={closeVisit} submit={t('common.save')}>
            {hidden}
            <SelectField label={t('visits.what')} name="status" defaultValue="cancelled"><option value="cancelled">{t('visit.cancelled')}</option>{may('no_show') && <option value="no_show">{t('visit.no_show')}</option>}</SelectField>
            <TextField label={t('leads.reason')} name="reason" required minLength={3} maxLength={300} />
          </FormSheet>
        )}
        <Button asChild variant="quiet" block><Link href={`/app/leads/${v.leads!.id}`}>{t('visits.openLead')}</Link></Button>
      </div>
    </>
  )
}
