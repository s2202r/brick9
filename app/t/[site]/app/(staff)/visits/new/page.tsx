import Link from 'next/link'
import { notFound } from 'next/navigation'
import { z } from 'zod'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { Field, SelectField } from '@/components/forms/field'
import { PlotPicker } from '@/components/visit/plot-picker'
import { Button } from '@/components/ui/button'
import { EmptyState, PageTitle, PermissionDenied } from '@/components/ui/states'
import { fromRow, kindText, priceText } from '@/lib/domain/property'
import { localDate } from '@/lib/domain/time'
import { showTime } from '@/lib/domain/visits'
import { getT, pageTitle } from '@/lib/server/lang'
import { staffPage } from '@/lib/server/access'
import { getSite } from '@/lib/server/site'
import { timeZoneOf } from '@/lib/server/time'
import { saveVisit } from '@/lib/server/visits'

export const generateMetadata = pageTitle('visits.book')

/** ?lead= books a visit, ?visit= moves one. */
export default async function VisitForm({ params, searchParams }: { params: Promise<{ site: string }>; searchParams: Promise<{ lead?: string; visit?: string }> }) {
  const t = await getT()
  const site = await getSite((await params).site)
  const staff = await staffPage(site)
  if (!staff) return <PermissionDenied />
  const query = await searchParams
  const uuid = (v?: string) => z.uuid().safeParse(v).data
  const { db, membership } = staff
  const visitId = uuid(query.visit)
  const visit = visitId ? (await db.from('visits').select('id, lead_id, visit_date, slot_id, mode, visit_plots(plot_id, position)').eq('tenant_id', site.tenantId).eq('id', visitId).maybeSingle()).data : null
  const leadId = visit?.lead_id ?? uuid(query.lead)
  if (!leadId) notFound()
  const [lead, slots, plots, zone] = await Promise.all([
    db.from('leads').select('id, name, interest_plot_id').eq('tenant_id', site.tenantId).eq('id', leadId).maybeSingle(),
    db.from('visit_slots').select('id, starts_at, ends_at').eq('tenant_id', site.tenantId).eq('is_active', true).order('starts_at'),
    db.from('plots').select('id, code, property_type, for_rent, name, bedrooms, price_to_paise, size_entered, price_paise, land_units(name_en, name_hi), locations(name_en, name_hi)').eq('tenant_id', site.tenantId).eq('status', 'published').order('created_at', { ascending: false }).limit(200),
    timeZoneOf(site.tenantId),
  ])
  const failed = lead.error ?? slots.error ?? plots.error
  if (failed) throw new Error(failed.message)
  if (!lead.data) notFound()
  const isAgent = membership.role === 'agent'
  const now = new Date()
  const chosen = visit ? visit.visit_plots.toSorted((a, b) => a.position - b.position).map((p) => p.plot_id) : lead.data.interest_plot_id ? [lead.data.interest_plot_id] : []
  const live = new Set(plots.data!.map((p) => p.id))

  if (slots.data!.length === 0) return <EmptyState title={t(isAgent ? 'visits.noSlotsAgent' : 'visits.noSlots')} action={!isAgent && <Button asChild><Link href="/app/settings/slots">{t('nav.slots')}</Link></Button>} />
  if (plots.data!.length === 0) return <EmptyState title={t('visits.noPlots')} action={!isAgent && <Button asChild><Link href="/app/plots">{t('nav.plots')}</Link></Button>} />
  return (
    <>
      <PageTitle title={t(visit ? 'visits.move' : 'visits.book')} help={visit ? t('visits.moveNote') : lead.data.name} />
      <ActionForm action={saveVisit} className="space-y-5">
        {visit ? <input type="hidden" name="visit" value={visit.id} /> : <input type="hidden" name="lead" value={lead.data.id} />}
        <div className="grid gap-5 sm:grid-cols-2 sm:gap-3">
          <Field label={t('visits.date')} name="date" type="date" required min={localDate(now, zone)} max={localDate(new Date(now.getTime() + 90 * 86_400_000), zone)} defaultValue={visit?.visit_date ?? localDate(now, zone)} />
          <SelectField label={t('visits.slot')} name="slot" required defaultValue={visit?.slot_id}>
            {slots.data!.map((s) => <option key={s.id} value={s.id}>{showTime(s.starts_at)} – {showTime(s.ends_at)}</option>)}
          </SelectField>
        </div>
        {!visit && <SelectField label={t('visits.mode')} name="mode" defaultValue="on_site"><option value="on_site">{t('visits.on_site')}</option><option value="video">{t('visits.video')}</option></SelectField>}
        <PlotPicker legend={t('visits.choosePlots')} chosen={chosen.filter((id) => live.has(id))} plots={plots.data!.map((p) => ({
          id: p.id, code: p.code.toUpperCase(), size: p.property_type === 'plot' && p.size_entered < 10_000 ? String(Math.round(p.size_entered)) : '',
          detail: `${kindText(fromRow(p), t)} · ${p.size_entered.toLocaleString('en-IN')} ${t.place(p.land_units)} · ${t.place(p.locations)} · ${priceText(fromRow(p), t)}`,
        }))} />
        <SubmitButton block size="lg">{t(visit ? 'common.save' : 'visits.book')}</SubmitButton>
      </ActionForm>
    </>
  )
}
