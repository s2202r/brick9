import { Phone } from 'lucide-react'
import Link from 'next/link'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { SelectField } from '@/components/forms/field'
import { FormSheet } from '@/components/forms/form-sheet'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { LiveRefresh } from '@/components/ui/live-refresh'
import { EmptyState, PageTitle, PermissionDenied } from '@/components/ui/states'
import { formatPriceShort } from '@/lib/domain/money'
import type { EnquiryKind } from '@/lib/domain/pages'
import type { PropertyType } from '@/lib/domain/types'
import { showDateTime } from '@/lib/domain/time'
import { staffPage } from '@/lib/server/access'
import { getT, pageTitle } from '@/lib/server/lang'
import { siteInfo } from '@/lib/server/public'
import { getSite } from '@/lib/server/site'
import { closeEnquiry, enquiryToLead } from '@/lib/server/site-pages'
import { timeZoneOf } from '@/lib/server/time'

export const generateMetadata = pageTitle('nav.enquiries')

export default async function Enquiries({ params }: { params: Promise<{ site: string }> }) {
  const t = await getT()
  const site = await getSite((await params).site)
  const staff = await staffPage(site, ['owner', 'manager'])
  if (!staff) return <PermissionDenied />
  const [{ data, error }, zone, info] = await Promise.all([
    staff.db.from('enquiries').select('id, kind, name, phone, property_type, for_rent, amount_paise, job_title, message, status, lead_id, created_at, location_id, locations(name_en, name_hi)').eq('tenant_id', site.tenantId).order('status', { ascending: false }).order('created_at', { ascending: false }).limit(200),
    timeZoneOf(site.tenantId), siteInfo(site.tenantId),
  ])
  if (error) throw new Error(error.message)
  const [open, closed] = [data.filter((e) => e.status === 'open'), data.filter((e) => e.status !== 'open')]
  const amount = (paise: number, rent: boolean) => { const text = formatPriceShort(paise, { lakh: t('unit.lakh'), crore: t('unit.crore') }); return rent ? t('price.month', { price: text }) : text }
  const facts = (e: (typeof data)[number]) => [e.job_title, e.for_rent && t('offer.rent'), e.property_type && t(`type.${e.property_type as PropertyType}`), e.locations && t.place(e.locations), e.amount_paise && amount(e.amount_paise, e.for_rent)].filter(Boolean).join(' · ')
  return (
    <>
      <LiveRefresh />
      <PageTitle wide title={t('nav.enquiries')} help={t('enquiries.help')} />
      {data.length === 0 && <EmptyState title={t('enquiries.empty')} help={t('enquiries.emptyHelp')} />}
      <ul className="grid gap-4 lg:grid-cols-2">
        {open.map((e) => (
          <li key={e.id} className="card flex flex-col rounded-xl p-5">
            <div className="flex items-start justify-between gap-3"><h2 className="text-xl leading-tight font-bold">{e.name}</h2><Chip tone="accent">{t(`enquiries.${e.kind as EnquiryKind}`)}</Chip></div>
            <p className="tnum mt-1 text-ink-soft">{e.phone} · {showDateTime(e.created_at, zone, t.lang)}</p>
            {facts(e) && <p className="tnum mt-3 text-lg font-semibold">{facts(e)}</p>}
            {e.message && <p className="mt-3 rounded-md bg-sunken px-4 py-3 whitespace-pre-line wrap-anywhere">{e.message}</p>}
            <div className="mt-auto grid grid-cols-2 gap-2 pt-5">
              <Button asChild><a href={`tel:${e.phone}`} aria-label={`${t('home.call')}: ${e.name}`}><Phone />{t('home.call')}</a></Button>
              {(e.kind === 'requirement' || e.kind === 'service') && (
                <FormSheet title={t('enquiries.toLead')} trigger={<Button variant="secondary">{t('enquiries.toLead')}</Button>} action={enquiryToLead} submit={t('enquiries.toLead')}>
                  <input type="hidden" name="id" value={e.id} />
                  <SelectField label={t('enq.area')} name="area" required defaultValue={e.location_id ?? ''}><option value="" disabled>{t('common.choose')}</option>{info.cities.map((c) => <optgroup key={c.id} label={t.place(c)}>{c.areas.map((a) => <option key={a.id} value={a.id}>{t.place(a)}</option>)}</optgroup>)}</SelectField>
                </FormSheet>
              )}
              {e.kind === 'service' && <Button asChild variant="secondary"><Link href={`/app/quotes/new?enquiry=${e.id}`}>{t('quotes.add')}</Link></Button>}
              {e.kind === 'property' && <Button asChild variant="secondary"><Link href="/app/plots/new">{t('plots.add')}</Link></Button>}
              <ActionForm action={closeEnquiry}><input type="hidden" name="id" value={e.id} /><SubmitButton block variant="quiet">{t('enquiries.done')}</SubmitButton></ActionForm>
            </div>
          </li>
        ))}
      </ul>
      {closed.length > 0 && (
        <section className="mt-9">
          <h2 className="text-xl font-bold">{t('enquiries.closed')}</h2>
          <p className="text-ink-soft">{t('enquiries.closedHelp')}</p>
          <ul className="mt-3 panel">
            {closed.map((e) => <li key={e.id} className="flex min-h-16 items-center justify-between gap-4 py-3 leading-snug"><span className="min-w-0"><span className="block font-semibold">{e.name}</span><span className="tnum block text-ink-soft">{[t(`enquiries.${e.kind as EnquiryKind}`), facts(e)].filter(Boolean).join(' · ')}</span></span>{e.lead_id && <Link href={`/app/leads/${e.lead_id}`} className="inline-flex min-h-11 shrink-0 items-center font-medium text-accent-text underline underline-offset-4">{t('nav.leads')}</Link>}</li>)}
          </ul>
        </section>
      )}
    </>
  )
}
