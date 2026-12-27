import { BadgeCheck, Building2, ChevronRight, ExternalLink, MapPin, Search } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { directoryPath } from '@/lib/domain/directory'
import { deriveAccent } from '@/lib/domain/theme'
import { showDate } from '@/lib/domain/time'
import type { Translate } from '@/lib/i18n'
import type { Dealer, searchDealers } from '@/lib/server/public'
import { originOf } from '@/lib/server/env'

/** A plain form, so it works before any script has loaded. */
export const DealerSearch = ({ t, value }: { t: Translate; value?: string }) => (
  <form action="/dealers" role="search" className="flex flex-col gap-3 sm:flex-row">
    <label className="relative flex-1"><span className="sr-only">{t('dealers.searchLabel')}</span><Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-ink-soft" aria-hidden />
      <input name="q" type="search" required minLength={2} maxLength={60} defaultValue={value} placeholder={t('dealers.searchLabel')} autoComplete="off" className="min-h-13 w-full rounded-md border border-line-strong bg-surface pr-4 pl-12 text-lg" /></label>
    <Button type="submit" size="lg">{t('dealers.search')}</Button>
  </form>
)

export const Verified = ({ t }: { t: Translate }) => <Chip tone="success" className="font-semibold"><BadgeCheck className="mr-1 inline size-4.5" aria-hidden />{t('dealers.verified')}</Chip>

/** One dealer. The card leads to the dealer's own website. */
export function DealerCard({ dealer: d, t, platform }: { dealer: Dealer; t: Translate; platform: string }) {
  const [origin, look] = [originOf(d.host), deriveAccent(d.accent, 'light')]
  return (
    <li className="card lift relative flex flex-col rounded-xl p-5">
      <div className="flex items-start gap-4">
        {d.logo ? <img src={`${origin}/media/logo/480?v=${d.version}`} alt="" loading="lazy" className="size-14 shrink-0 rounded-md bg-surface object-contain" />
          : <span className="grid size-14 shrink-0 place-items-center rounded-md text-2xl font-extrabold" style={{ background: look.accent, color: look.onAccent }} aria-hidden>{[...d.name][0]}</span>}
        <div className="min-w-0 flex-1">
          <h3 className="text-xl leading-tight font-bold wrap-anywhere"><a href={origin} className="after:absolute after:inset-0">{d.name}</a></h3>
          {d.places.length > 0 && <p className="mt-1 flex items-start gap-1.5 leading-snug text-ink-soft"><MapPin className="mt-0.5 size-4.5 shrink-0 text-accent-text" aria-hidden />{d.places.map((p) => t.place(p)).join(', ')}</p>}
        </div>
      </div>
      {d.checks.length > 0 && d.verifiedOn && <div className="mt-4"><Verified t={t} /><p className="mt-1.5 leading-snug text-ink-soft">{t('dealers.verifiedBy', { platform, date: showDate(d.verifiedOn, t.lang), list: d.checks.map((c) => t(`dealers.check.${c}`)).join(', ') })}</p></div>}
      <p className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-4 font-semibold whitespace-nowrap"><span className="tnum flex items-center gap-1.5"><Building2 className="size-4.5 text-ink-soft" aria-hidden />{t('dealers.live', { n: d.live })}</span><span className="flex items-center gap-1.5 text-accent-text">{t('dealers.open')}<ExternalLink className="size-4.5" aria-hidden /></span></p>
    </li>
  )
}

/** What a search found: places first, then dealers by name. */
export function SearchHits({ hits, t }: { hits: Awaited<ReturnType<typeof searchDealers>>; t: Translate }) {
  return (
    <div className="space-y-8">
      {hits.places.length > 0 && <section><h2 className="mb-3 text-xl font-bold">{t('dealers.places')}</h2><ul className="panel">
        {hits.places.map((p) => { const last = p.path.at(-1)!; return (
          <li key={directoryPath(p.path)}><Link href={directoryPath(p.path)} className="flex min-h-16 items-center gap-4 py-3 leading-snug"><span className="min-w-0 flex-1"><span className="block text-lg font-semibold">{t.place(last)}</span><span className="block text-ink-soft">{t(`dealers.level.${last.level}`)}{p.path.length > 1 && ` · ${p.path.slice(0, -1).reverse().map((x) => t.place(x)).join(', ')}`}</span></span><span className="tnum text-ink-soft">{t('dealers.count', { n: p.dealers })}</span><ChevronRight className="shrink-0 text-ink-soft" aria-hidden /></Link></li>
        ) })}
      </ul></section>}
      {hits.dealers.length > 0 && <section><h2 className="mb-3 text-xl font-bold">{t('dealers.nav')}</h2><ul className="panel">
        {hits.dealers.map((d) => <li key={d.host}><a href={originOf(d.host)} className="flex min-h-16 items-center gap-3 py-3 text-lg font-semibold"><span className="min-w-0 flex-1 wrap-anywhere">{d.name}</span>{d.verified && <Verified t={t} />}<ExternalLink className="size-5 shrink-0 text-ink-soft" aria-hidden /></a></li>)}
      </ul></section>}
    </div>
  )
}
