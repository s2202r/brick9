import type { Metadata } from 'next'
import { MessageCircle, Phone, Star, Wallet } from 'lucide-react'
import Link from 'next/link'
import { PrintButton } from '@/components/billing/print-button'
import { besideLast, CareReport } from '@/components/care/care-report'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { CheckField } from '@/components/forms/field'
import { PageHead } from '@/components/public/page-head'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { StaffWords } from '@/components/ui/staff-words'
import { Toaster } from '@/components/ui/toast'
import { upiLink, type Months } from '@/lib/domain/care'
import { formatRupees } from '@/lib/domain/money'
import { localDate, showDate } from '@/lib/domain/time'
import { answerCare, sellFromCare } from '@/lib/server/care-public-actions'
import { clientPage, type ClientJob } from '@/lib/server/care-public'
import { getT } from '@/lib/server/lang'
import { siteInfo } from '@/lib/server/public'
import { getSite } from '@/lib/server/site'
import { whatsappLink } from '@/lib/server/website'

/** The address is the land owner's key, so it is kept out of search and out of other sites' logs. */
export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getT())('mycare.title'), robots: { index: false, follow: false }, referrer: 'no-referrer' })

export default async function MyProperty({ params }: { params: Promise<{ site: string; token: string }> }) {
  const t = await getT()
  const { site: segment, token } = await params
  const site = await getSite(segment)
  const [page, info] = await Promise.all([clientPage(site.tenantId, token), siteInfo(site.tenantId)])
  const contact = (
    <div className="mt-5 flex flex-wrap gap-3 print:hidden">
      {site.contactPhone && <Button asChild variant="secondary" className="flex-1 sm:flex-none"><a href={`tel:${site.contactPhone}`}><Phone />{t('home.call')}</a></Button>}
      {info.whatsapp && <Button asChild variant="secondary" className="flex-1 sm:flex-none"><a href={whatsappLink(info.whatsapp)} rel="noreferrer"><MessageCircle />WhatsApp</a></Button>}
    </div>
  )
  if (!page) return <div className="mx-auto max-w-md px-4 pt-8"><h1 className="text-[1.625rem] leading-[1.1] font-extrabold">{t('mycare.title')}</h1><p className="mt-2 text-ink-soft">{t('mycare.invalid', { tenant: site.name })}</p>{contact}</div>

  const file = (id: string) => `/my-property/${token}/file/${id}`
  const due = page.properties.flatMap((p) => p.jobs).reduce((n, j) => n + Math.max(0, j.duePaise), 0)
  const ask = (what: 'job' | 'plan' | 'cost', id: string, price: number, yesLabel: string, withTick: boolean) => (
    <div className="mt-4 space-y-3">
      <ActionForm action={answerCare} className="space-y-3">
        <input type="hidden" name="token" value={token} /><input type="hidden" name="what" value={what} /><input type="hidden" name="id" value={id} /><input type="hidden" name="price" value={price} /><input type="hidden" name="yes" value="yes" />
        {withTick && <CheckField name="agree" required label={t('mycare.agree', { tenant: site.name })} />}
        <SubmitButton block size="lg">{yesLabel}</SubmitButton>
      </ActionForm>
      <ActionForm action={answerCare} confirm={t('mycare.noAsk')}><input type="hidden" name="token" value={token} /><input type="hidden" name="what" value={what} /><input type="hidden" name="id" value={id} /><input type="hidden" name="price" value={price} /><input type="hidden" name="yes" value="no" /><SubmitButton block variant="secondary">{t('mycare.no')}</SubmitButton></ActionForm>
    </div>
  )
  const photosOf = (j: ClientJob) => (j.report?.photos ?? []).map((x) => ({ ...x, url: file(x.id) }))
  return (
    <>
      <div className="print:hidden"><PageHead title={t('mycare.hello', { name: page.name })} text={t('mycare.text', { tenant: site.name })} /></div>
      <div className="mx-auto max-w-4xl px-4 pt-8 lg:pt-12">
        {due > 0 && (
          <section className="survey mb-8 rounded-xl bg-accent p-5 text-on-accent shadow-lift sm:p-7 print:hidden">
            <p className="font-semibold">{t('mycare.toPay', { tenant: site.name })}</p><p className="tnum wide mt-1 text-4xl leading-none font-extrabold">{formatRupees(due)}</p>
            {page.pay.upi && <><Button asChild variant="inverse" size="lg" className="mt-4 w-full sm:w-auto"><a href={upiLink(page.pay.upi, site.name, due, t('pages.property-care'))}><Wallet />{t('mycare.payUpi')}</a></Button><p className="mt-3 wrap-anywhere select-all">{page.pay.upi}</p></>}
            {page.pay.note && <p className="mt-3 whitespace-pre-line wrap-anywhere">{page.pay.note}</p>}
            <p className="mt-3">{t('mycare.payHelp', { tenant: site.name })}</p>
          </section>
        )}
        {page.properties.map((p) => {
          const sent = p.jobs.filter((j) => j.report)
          const asked = p.jobs.filter((j) => j.status === 'quoted')
          const open = p.jobs.filter((j) => !['quoted', 'sent', 'cancelled'].includes(j.status))
          return (
            <section key={p.id} className="mb-12">
              <h2 className="text-2xl leading-tight font-bold lg:text-3xl">{p.label}</h2>
              {p.area && <p className="text-lg text-ink-soft">{t.place(p.area)}</p>}
              <div className="mt-5 space-y-5">
                {asked.map((j) => (
                  <article key={j.id} className="card lit rounded-xl p-5 sm:p-6 print:hidden">
                    <div className="flex items-start justify-between gap-3"><h3 className="text-xl font-bold">{j.name}</h3><Chip tone="warning">{t('mycare.yourYes')}</Chip></div>
                    <p className="tnum wide mt-2 text-3xl font-extrabold">{formatRupees(j.pricePaise ?? 0)}</p>
                    {j.words && <p className="mt-2 text-lg whitespace-pre-line wrap-anywhere">{j.words}</p>}
                    {ask('job', j.id, j.pricePaise ?? 0, t('mycare.yes'), true)}
                  </article>
                ))}
                {p.plans.map((x) => (
                  <article key={x.id} className="card rounded-xl p-5 sm:p-6 print:hidden">
                    <div className="flex items-start justify-between gap-3"><h3 className="text-xl font-bold">{x.name}</h3>{x.status !== 'requested' && <Chip tone={x.status === 'active' ? 'success' : 'warning'}>{t(x.status === 'offered' ? 'mycare.yourYes' : `care.plan.${x.status}`)}</Chip>}</div>
                    {x.pricePaise !== null && <p className="tnum mt-2 text-lg"><b className="wide text-2xl">{formatRupees(x.pricePaise)}</b> · {x.kind === 'caretaker' ? t('care.eachMonth') : `${t('care.eachVisit')} · ${t(`care.months.${x.months as Months}`)}`}</p>}
                    {x.kind === 'caretaker' && x.status !== 'offered' && x.status !== 'requested' && <p className="mt-1">{x.caretaker && x.hours ? <>{t('care.caretaker')}: <b>{x.caretaker}</b> · {t(`care.hours.${x.hours}`)}</> : t('mycare.caretakerSoon', { tenant: site.name })}</p>}
                    {x.status === 'requested' ? <p className="mt-2">{t('mycare.priceSoon', { tenant: site.name })}</p> : x.next && <p className="tnum mt-1">{t('care.nextVisit')}: <b>{showDate(x.next, t.lang)}</b></p>}
                    {x.status === 'offered' && ask('plan', x.id, x.pricePaise ?? 0, t('mycare.yes'), true)}
                    {(x.status === 'active' || x.status === 'paused') && <ActionForm action={answerCare} confirm={t('mycare.stopAsk')} className="mt-3"><input type="hidden" name="token" value={token} /><input type="hidden" name="what" value="stop" /><input type="hidden" name="id" value={x.id} /><input type="hidden" name="price" value="0" /><input type="hidden" name="yes" value="no" /><SubmitButton size="sm" variant="secondary">{t('mycare.stop')}</SubmitButton></ActionForm>}
                  </article>
                ))}
                {open.length > 0 && <ul className="panel print:hidden">{open.map((j) => <li key={j.id} className="flex min-h-16 items-center justify-between gap-4 py-3 leading-snug"><span><span className="block font-semibold">{j.name}</span>{j.due && <span className="tnum text-ink-soft">{showDate(j.due, t.lang)}</span>}</span><Chip tone="accent">{t(j.status === 'requested' ? 'mycare.priceComing' : j.status === 'accepted' ? 'mycare.planned' : 'mycare.underway')}</Chip></li>)}</ul>}
                {p.jobs.flatMap((j) => j.costs.filter((c) => c.status === 'asked' && j.status !== 'cancelled').map((c) => (
                  <article key={c.id} className="card lit rounded-xl p-5 sm:p-6 print:hidden">
                    <p className="text-ink-soft">{t('mycare.costFor', { job: j.name })}</p><h3 className="text-xl font-bold">{c.name}</h3><p className="tnum wide mt-1 text-2xl font-extrabold">{formatRupees(c.pricePaise)}</p>
                    {c.bill && <a href={file(c.id)} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center font-medium text-accent-text underline underline-offset-4">{t('care.seeBill')}</a>}
                    {ask('cost', c.id, c.pricePaise, t('mycare.costYes'), false)}
                  </article>
                )))}
                {sent.map((j, i) => {
                  // The report before this one, from the same corners.
                  const last = j.kind === 'work' ? undefined : sent.slice(i + 1).find((x) => x.kind !== 'work')
                  return (
                    <details key={j.id} open={i === 0} className="card group rounded-xl p-5 sm:p-6">
                      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 leading-snug"><span><span className="block text-xl font-bold">{j.name}</span><span className="tnum text-ink-soft">{showDate(localDate(new Date(j.report!.sent), page.zone), t.lang)}</span></span><span className="shrink-0 font-semibold text-accent-text print:hidden"><span className="group-open:hidden">{t('mycare.openReport')}</span><span className="hidden group-open:inline">{t('common.close')}</span></span></summary>
                      <div className="mt-5"><CareReport t={t} zone={page.zone} tenant={site.name} kind={j.kind} type={p.type} {...j.report!} photos={besideLast(photosOf(j), last ? photosOf(last) : [])} />
                        <dl className="tnum mt-5 divide-y divide-line border-y border-line">
                          {j.pricePaise !== null && <div className="flex justify-between gap-4 py-2.5"><dt>{t('care.price')}</dt><dd className="font-semibold">{formatRupees(j.pricePaise)}</dd></div>}
                          {j.costs.filter((c) => c.status === 'yes').map((c) => <div key={c.id} className="flex justify-between gap-4 py-2.5"><dt>{c.name}{c.bill && <> · <a href={file(c.id)} target="_blank" rel="noreferrer" className="text-accent-text underline underline-offset-4">{t('care.seeBill')}</a></>}</dt><dd className="font-semibold">{formatRupees(c.pricePaise)}</dd></div>)}
                          <div className="flex justify-between gap-4 py-2.5"><dt>{t('mycare.paid')}</dt><dd className="font-semibold text-success">{formatRupees(j.paidPaise)}</dd></div>
                          <div className="flex justify-between gap-4 py-2.5 font-bold"><dt>{t('care.due')}</dt><dd>{formatRupees(Math.max(0, j.duePaise))}</dd></div>
                        </dl></div>
                    </details>
                  )
                })}
                {p.jobs.length === 0 && p.plans.length === 0 && <p className="text-ink-soft">{t('mycare.nothing')}</p>}
                <ActionForm action={sellFromCare} confirm={t('mycare.sellHelp', { tenant: site.name })} className="print:hidden"><input type="hidden" name="token" value={token} /><input type="hidden" name="property" value={p.id} /><SubmitButton variant="secondary">{t('mycare.sell')}</SubmitButton></ActionForm>
              </div>
            </section>
          )
        })}
        <div className="print:hidden"><StaffWords><PrintButton /></StaffWords></div>
        {page.properties.some((p) => p.jobs.some((j) => j.report)) && <Button asChild variant="secondary" className="mt-3 print:hidden"><Link href={`/review/${token}`}><Star aria-hidden />{t('review.write')}</Link></Button>}
        <p className="mt-6 rounded-lg bg-sunken px-4 py-3 font-medium print:hidden">{t('mycare.keep')}</p>
        {contact}
      </div>
      <Toaster />
    </>
  )
}
