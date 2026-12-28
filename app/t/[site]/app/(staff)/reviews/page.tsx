import Link from 'next/link'
import { TextField } from '@/components/forms/field'
import { FormSheet } from '@/components/forms/form-sheet'
import { RatingLine, Stars } from '@/components/public/stars'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { EmptyState, PageTitle, PermissionDenied } from '@/components/ui/states'
import { showDateTime } from '@/lib/domain/time'
import { staffPage } from '@/lib/server/access'
import { getT, pageTitle } from '@/lib/server/lang'
import { siteInfo } from '@/lib/server/public'
import { answerReview } from '@/lib/server/quotes'
import { getSite } from '@/lib/server/site'
import { timeZoneOf } from '@/lib/server/time'

export const generateMetadata = pageTitle('nav.reviews')

export default async function Reviews({ params }: { params: Promise<{ site: string }> }) {
  const t = await getT()
  const site = await getSite((await params).site)
  const staff = await staffPage(site, ['owner', 'manager'])
  if (!staff) return <PermissionDenied />
  const [{ data, error }, zone, info] = await Promise.all([
    staff.db.from('reviews').select('id, stars, body, shown_name, reply, asked_at, hidden_at, hidden_reason, created_at, quote_id, deal_id, care_client_id').eq('tenant_id', site.tenantId).order('created_at', { ascending: false }).limit(300),
    timeZoneOf(site.tenantId), siteInfo(site.tenantId),
  ])
  if (error) throw new Error(error.message)
  const source = (r: (typeof data)[number]) => (r.quote_id ? ['quote', `/app/quotes/${r.quote_id}`] : r.deal_id ? ['deal', `/app/deals/${r.deal_id}`] : ['care', '/app/care']) as ['quote' | 'deal' | 'care', string]
  return (
    <>
      <PageTitle wide title={t('nav.reviews')} help={t('reviews.help')} />
      <RatingLine rating={info.rating} t={t} className="mb-6 text-lg" />
      {data.length === 0 && <EmptyState title={t('reviews.none')} help={t('reviews.noneHelp')} />}
      <ul className="grid gap-4 lg:grid-cols-2">
        {data.map((r) => {
          const [kind, href] = source(r)
          return (
            <li key={r.id} className="card flex flex-col rounded-xl p-5">
              <div className="flex items-start justify-between gap-3"><Stars n={r.stars} t={t} />{r.hidden_at ? <Chip tone="danger">{t('reviews.hidden')}</Chip> : r.asked_at && <Chip tone="warning">{t('reviews.asked')}</Chip>}</div>
              {r.body && <p className="mt-3 text-lg whitespace-pre-line wrap-anywhere">{r.body}</p>}
              <p className="tnum mt-3 text-ink-soft">{r.shown_name} · <Link href={href} className="font-medium text-accent-text underline underline-offset-4">{t(`review.about.${kind}`)}</Link> · {showDateTime(r.created_at, zone, t.lang)}</p>
              {r.hidden_at && <p className="mt-2">{t('reviews.hiddenWhy', { reason: r.hidden_reason })}</p>}
              {r.reply && <div className="mt-3 rounded-md bg-sunken px-4 py-3"><p className="font-semibold">{t('review.replyFrom', { tenant: site.name })}</p><p className="whitespace-pre-line wrap-anywhere">{r.reply}</p></div>}
              <div className="mt-auto flex flex-wrap gap-2 pt-5">
                <FormSheet title={t('reviews.reply')} trigger={<Button size="sm">{t(r.reply ? 'reviews.changeReply' : 'reviews.reply')}</Button>} action={answerReview} submit={t('common.save')}><input type="hidden" name="id" value={r.id} /><TextField label={t('reviews.replyText')} name="reply" maxLength={1000} rows={5} defaultValue={r.reply} hint={t('reviews.replyHelp')} /></FormSheet>
                {!r.hidden_at && !r.asked_at && <FormSheet title={t('reviews.ask')} trigger={<Button size="sm" variant="secondary">{t('reviews.ask')}</Button>} action={answerReview} submit={t('reviews.askSend')}><input type="hidden" name="id" value={r.id} /><TextField label={t('reviews.askText')} name="ask" required minLength={3} maxLength={500} rows={4} hint={t('reviews.askHelp')} /></FormSheet>}
              </div>
            </li>
          )
        })}
      </ul>
    </>
  )
}
