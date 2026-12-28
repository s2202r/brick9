import type { Metadata } from 'next'
import { MessageCircle, Phone, Star } from 'lucide-react'
import Link from 'next/link'
import { PrintButton } from '@/components/billing/print-button'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { CheckField } from '@/components/forms/field'
import { PageHead } from '@/components/public/page-head'
import { QuoteSheet } from '@/components/quotes/quote-sheet'
import { Button } from '@/components/ui/button'
import { StaffWords } from '@/components/ui/staff-words'
import { Toaster } from '@/components/ui/toast'
import { billRupees } from '@/lib/domain/credit-total'
import { localDate, showDate } from '@/lib/domain/time'
import { customerQuote } from '@/lib/server/customer-public'
import { answerQuote } from '@/lib/server/customer-public-actions'
import { getT } from '@/lib/server/lang'
import { siteInfo } from '@/lib/server/public'
import { getSite } from '@/lib/server/site'
import { whatsappLink } from '@/lib/server/website'

/** The address is the customer's key, so it is kept out of search and out of other sites' logs. */
export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getT())('quotes.one'), robots: { index: false, follow: false }, referrer: 'no-referrer' })

export default async function MyQuote({ params }: { params: Promise<{ site: string; token: string }> }) {
  const t = await getT()
  const { site: segment, token } = await params
  const site = await getSite(segment)
  const [q, info] = await Promise.all([customerQuote(site.tenantId, token), siteInfo(site.tenantId)])
  const contact = (
    <div className="mt-5 flex flex-wrap gap-3 print:hidden">
      {site.contactPhone && <Button asChild variant="secondary" className="flex-1 sm:flex-none"><a href={`tel:${site.contactPhone}`}><Phone />{t('home.call')}</a></Button>}
      {info.whatsapp && <Button asChild variant="secondary" className="flex-1 sm:flex-none"><a href={whatsappLink(info.whatsapp)} rel="noreferrer"><MessageCircle />WhatsApp</a></Button>}
    </div>
  )
  if (!q) return <><PageHead title={t('quotes.one')} /><div className="mx-auto max-w-md px-4 pt-8"><p className="text-lg">{t('myquote.invalid', { tenant: site.name })}</p>{contact}</div></>
  const day = (iso: string) => showDate(localDate(new Date(iso), q.zone), t.lang)
  const yes = q.status === 'accepted' || q.status === 'done'
  const hidden = <><input type="hidden" name="token" value={token} /><input type="hidden" name="total" value={q.totalPaise} /></>
  return (
    <>
      <div className="print:hidden"><PageHead title={q.title} text={t('myquote.text', { tenant: site.name, name: q.name })} /></div>
      <div className="mx-auto max-w-3xl px-4 pt-8 lg:pt-12">
        <article className="card rounded-xl p-5 sm:p-8 print:border-0 print:p-0 print:shadow-none">
          <header className="mb-6 flex flex-wrap justify-between gap-x-10 gap-y-4 leading-snug">
            <div><h2 className="wide text-2xl font-bold">{info.legalName || site.name}</h2>{info.address && <p className="whitespace-pre-line text-ink-soft">{info.address}</p>}{site.contactPhone && <p className="tnum text-ink-soft">{site.contactPhone}</p>}</div>
            <dl className="tnum grid grid-cols-[auto_auto] gap-x-4"><dt className="text-ink-soft">{t('quotes.one')}</dt><dd className="font-bold">{q.number}</dd><dt className="text-ink-soft">{t('invoice.date')}</dt><dd className="font-bold">{day(q.sent)}</dd><dt className="text-ink-soft">{t('quotes.valid')}</dt><dd className="font-bold">{showDate(q.validUntil, t.lang)}</dd></dl>
            <p className="w-full"><span className="text-ink-soft">{t('myquote.for')}:</span> <b>{q.name}</b>{q.place && `, ${q.place}`}</p>
          </header>
          <QuoteSheet t={t} items={q.items} stages={q.stages} terms={q.terms} gstBps={q.gstBps} subtotal={q.subtotalPaise} gst={q.gstPaise} total={q.totalPaise} />
        </article>
        <div className="mt-6 print:hidden">
          {yes && q.answered && <div role="status" className="card lit rounded-xl p-6"><p className="wide text-2xl font-bold text-success">{t('myquote.yes', { date: day(q.answered) })}</p><p className="mt-1 text-lg">{t('myquote.yesHelp', { tenant: site.name })}</p>
            <Button asChild size="lg" variant="secondary" className="mt-4"><Link href={`/review/${token}`}><Star aria-hidden />{t(q.reviewed ? 'review.change' : 'review.write')}</Link></Button></div>}
          {q.status === 'declined' && <p role="status" className="card rounded-xl p-6 text-lg font-semibold">{t('myquote.no')}</p>}
          {q.status === 'withdrawn' && <p className="card rounded-xl p-6 text-lg font-semibold">{t('myquote.withdrawn', { tenant: site.name })}</p>}
          {q.expired && <p className="card rounded-xl p-6 text-lg font-semibold">{t('myquote.expired', { tenant: site.name })}</p>}
          {q.status === 'sent' && !q.expired && (
            <div className="card lit space-y-4 rounded-xl p-6">
              <ActionForm action={answerQuote} className="space-y-4">{hidden}<input type="hidden" name="yes" value="yes" /><CheckField name="agree" required label={t('myquote.agree', { tenant: site.name, total: billRupees(q.totalPaise) })} /><SubmitButton block size="lg">{t('mycare.yes')}</SubmitButton></ActionForm>
              <ActionForm action={answerQuote} confirm={t('mycare.noAsk')}>{hidden}<input type="hidden" name="yes" value="no" /><SubmitButton block variant="secondary">{t('mycare.no')}</SubmitButton></ActionForm>
              <p className="text-ink-soft">{t('myquote.free', { tenant: site.name })}</p>
            </div>
          )}
          <div className="mt-6"><StaffWords><PrintButton /></StaffWords></div>
        </div>
        {contact}
      </div>
      <Toaster />
    </>
  )
}
