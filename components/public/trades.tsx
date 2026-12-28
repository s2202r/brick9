import { MapPin } from 'lucide-react'
import { Chip } from '@/components/ui/chip'
import { formatRupees } from '@/lib/domain/money'
import type { PriceUnit } from '@/lib/domain/trades'
import type { Translate } from '@/lib/i18n'
import type { SiteTrade, SiteWork } from '@/lib/server/public'

export const offerPrice = (o: { pricePaise: number | null; per: PriceUnit }, t: Translate) => (o.pricePaise === null ? t('care.afterTalk') : `${formatRupees(o.pricePaise)} ${t(`trades.per.${o.per}`)}`)

/** What one trade offers, with its prices. */
export const Offerings = ({ trade, t }: { trade: SiteTrade; t: Translate }) => (
  <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
    {trade.offerings.map((o) => (
      <li key={o.id} className="card flex flex-col rounded-xl p-5 lg:p-6">
        <h3 className="text-xl leading-tight font-bold">{o.name}</h3>
        {o.detail && <p className="mt-2 mb-4 whitespace-pre-line text-ink-soft">{o.detail}</p>}
        <p className="tnum wide mt-auto pt-2 text-xl font-extrabold">{offerPrice(o, t)}</p>
      </li>
    ))}
  </ul>
)

/** Work the business says it did, with its own photos. */
export function WorkCard({ work: w, trade, t, eager }: { work: SiteWork; trade?: string; t: Translate; eager?: boolean }) {
  const src = (n: number, width: number) => `/media/work-${w.id}-${n}/${width}`
  return (
    <li className="card flex flex-col overflow-hidden rounded-xl">
      <ul className="strip snap-x snap-mandatory" tabIndex={w.photos > 1 ? 0 : undefined} aria-label={w.photos > 1 ? w.title : undefined}>
        {Array.from({ length: w.photos }, (_, i) => i + 1).map((n) => <li key={n} className="aspect-[4/3] w-full shrink-0 snap-start"><img src={src(n, 480)} srcSet={`${src(n, 480)} 480w, ${src(n, 960)} 960w`} sizes="(min-width: 1024px) 25rem, (min-width: 640px) 46vw, 94vw" alt={`${w.title}, ${n}/${w.photos}`} loading={eager && n === 1 ? 'eager' : 'lazy'} className="size-full object-cover" /></li>)}
      </ul>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="text-xl leading-tight font-bold">{w.title}</h3>
        {(w.place || w.year) && <p className="tnum mt-1.5 flex items-start gap-1.5 leading-snug text-ink-soft"><MapPin className="mt-0.5 size-4.5 shrink-0 text-accent-text" aria-hidden />{[w.place, w.year].filter(Boolean).join(' · ')}</p>}
        {w.detail && <p className="mt-2 whitespace-pre-line text-ink-soft">{w.detail}</p>}
        {(trade || w.photos > 1) && <p className="mt-auto flex flex-wrap gap-2 pt-4">{trade && <Chip>{trade}</Chip>}{w.photos > 1 && <Chip>{t('trades.nPhotos', { n: w.photos })}</Chip>}</p>}
      </div>
    </li>
  )
}
