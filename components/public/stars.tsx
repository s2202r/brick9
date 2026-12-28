import { Star } from 'lucide-react'
import type { Rating } from '@/lib/domain/quotes'
import { STARS } from '@/lib/domain/quotes'
import type { Translate } from '@/lib/i18n'
import type { SiteReview } from '@/lib/server/public'
import { showDate } from '@/lib/domain/time'
import { cn } from '@/lib/utils'

/** Stars with the number in words for whoever cannot see them. */
export const Stars = ({ n, t, className }: { n: number; t: Translate; className?: string }) => (
  <span role="img" aria-label={t('review.outOf', { n })} className={cn('inline-flex gap-0.5 text-accent-text', className)}>{STARS.map((x) => <Star key={x} className={cn('size-5', x <= Math.round(n) ? 'fill-current' : 'opacity-35')} aria-hidden />)}</span>
)

/** "4.5 · 12 reviews". Only shown when there is a review. */
export const RatingLine = ({ rating, t, className }: { rating: Rating | null; t: Translate; className?: string }) => rating && (
  <p className={cn('tnum flex flex-wrap items-center gap-x-2 gap-y-1 leading-snug', className)}><Stars n={rating.stars} t={t} /><b>{rating.stars.toLocaleString('en-IN', { minimumFractionDigits: 1 })}</b><span className="text-ink-soft">{t(rating.n === 1 ? 'review.one' : 'review.many', { n: rating.n })}</span></p>
)

/** One customer's words, untouched, with what the business answered. */
export const ReviewCard = ({ review: r, t, tenant }: { review: SiteReview; t: Translate; tenant: string }) => (
  <figure className="card rounded-xl p-6">
    <Stars n={r.stars} t={t} />
    {r.body && <blockquote className="mt-3 text-lg leading-relaxed whitespace-pre-line wrap-anywhere">{r.body}</blockquote>}
    <figcaption className="mt-4 border-t border-line pt-4"><span className="block font-bold wrap-anywhere">{r.name}</span><span className="tnum block text-ink-soft">{t(`review.about.${r.about}`)} · {showDate(r.on, t.lang)}</span></figcaption>
    {r.reply && <div className="mt-4 rounded-md bg-sunken px-4 py-3"><p className="font-semibold">{t('review.replyFrom', { tenant })}</p><p className="whitespace-pre-line wrap-anywhere">{r.reply}</p></div>}
  </figure>
)
