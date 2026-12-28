import Link from 'next/link'
import { Phone } from 'lucide-react'
import { notFound } from 'next/navigation'
import { z } from 'zod'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { LinkForm } from '@/components/quotes/link-form'
import { QuoteChip } from '@/components/quotes/quote-chip'
import { QuoteSheet } from '@/components/quotes/quote-sheet'
import { Button } from '@/components/ui/button'
import { LiveRefresh } from '@/components/ui/live-refresh'
import { PageTitle, PermissionDenied } from '@/components/ui/states'
import type { QuoteStep } from '@/lib/domain/quotes'
import { localDate, showDate, showDateTime } from '@/lib/domain/time'
import { staffPage } from '@/lib/server/access'
import { quoteLines, quoteStages } from '@/lib/server/customer-public'
import { getT, pageTitle } from '@/lib/server/lang'
import { moveQuote } from '@/lib/server/quotes'
import { getSite } from '@/lib/server/site'
import { timeZoneOf } from '@/lib/server/time'

export const generateMetadata = pageTitle('quotes.one')

export default async function Quote({ params }: { params: Promise<{ site: string; id: string }> }) {
  const t = await getT()
  const { site: segment, id } = await params
  const site = await getSite(segment)
  const staff = await staffPage(site, ['owner', 'manager'])
  if (!staff) return <PermissionDenied />
  if (!z.uuid().safeParse(id).success) notFound()
  const [{ data: q, error }, newer, zone] = await Promise.all([
    staff.db.from('quotes').select('*').eq('tenant_id', site.tenantId).eq('id', id).maybeSingle(),
    staff.db.from('quotes').select('id, number').eq('tenant_id', site.tenantId).eq('replaces_id', id).limit(5),
    timeZoneOf(site.tenantId),
  ])
  const failed = error ?? newer.error
  if (failed) throw new Error(failed.message)
  if (!q) notFound()
  const status = q.status as QuoteStep
  const expired = status === 'sent' && q.valid_until < localDate(new Date(), zone)
  const move = (to: 'withdrawn' | 'done' | 'deleted', label: string, ask: string, primary = false) => <ActionForm action={moveQuote} confirm={ask}><input type="hidden" name="id" value={q.id} /><input type="hidden" name="to" value={to} /><SubmitButton block variant={primary ? 'primary' : 'secondary'}>{label}</SubmitButton></ActionForm>
  const again = !q.erased_at && ['sent', 'declined', 'withdrawn'].includes(status) && <Button asChild block variant="secondary"><Link href={`/app/quotes/new?from=${q.id}`}>{t('quotes.replace')}</Link></Button>
  return (
    <>
      <LiveRefresh />
      <PageTitle wide title={q.title} help={<span className="tnum flex flex-wrap items-center gap-x-3 gap-y-1"><span>{t('quotes.no', { n: q.number })} · {q.customer_name}{q.place && ` · ${q.place}`}</span><QuoteChip t={t} status={status} expired={expired} /></span>} />
      <div className="grid items-start gap-6 lg:grid-cols-[1.7fr_1fr]">
        <article className="card rounded-xl p-5 sm:p-7"><QuoteSheet t={t} items={quoteLines.parse(q.items)} stages={quoteStages.parse(q.stages)} terms={q.terms} gstBps={q.gst_bps} subtotal={q.subtotal_paise} gst={q.gst_paise} total={q.total_paise} /></article>
        <aside className="space-y-4 lg:sticky lg:top-24">
          {status === 'accepted' && q.answered_at && <div className="card lit rounded-xl p-5"><p className="wide text-xl font-bold text-success">{t('quotes.saidYes')}</p><p className="tnum text-ink-soft">{showDateTime(q.answered_at, zone, t.lang)}</p><p className="mt-2">{q.accepted_text}</p>{q.flagged && <p className="mt-2 font-semibold text-danger">{t('quotes.flagged')}</p>}</div>}
          {status === 'declined' && <p className="card rounded-xl p-5 font-semibold">{t('quotes.saidNo')}</p>}
          {newer.data!.map((n) => <Link key={n.id} href={`/app/quotes/${n.id}`} className="card block rounded-xl p-5 font-semibold text-accent-text underline underline-offset-4">{t('quotes.newer', { n: n.number })}</Link>)}
          <p className="tnum">{t('quotes.valid')}: <b>{showDate(q.valid_until, t.lang)}</b></p>
          {q.phone && <Button asChild block variant="secondary"><a href={`tel:${q.phone}`}><Phone />{t('home.call')}: {q.phone}</a></Button>}
          {/* One form for every step: sending turns a draft into a sent one, and the link just made must stay on the screen. */}
          {['draft', 'sent', 'accepted', 'done'].includes(status) && !q.erased_at && <LinkForm id={q.id} kind="quote" quiet={status !== 'draft'} label={t(status === 'draft' ? 'quotes.send' : status === 'sent' ? 'quotes.again' : 'quotes.askReview')} confirm={status === 'draft' ? t('quotes.sendAsk') : undefined} />}
          {(status === 'accepted' || status === 'done') && !q.erased_at && <p className="text-ink-soft">{t('quotes.reviewHelp')}</p>}
          {status === 'draft' && <><Button asChild block variant="secondary"><Link href={`/app/quotes/${q.id}/edit`}>{t('common.edit')}</Link></Button>{move('deleted', t('common.remove'), t('quotes.deleteAsk'))}</>}
          {status === 'accepted' && move('done', t('quotes.finish'), t('quotes.finishAsk'), true)}
          {again}
          {status === 'sent' && move('withdrawn', t('quotes.withdraw'), t('quotes.withdrawAsk'))}
        </aside>
      </div>
    </>
  )
}
