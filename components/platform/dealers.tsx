import { BadgeCheck, Building2, ChevronRight, ExternalLink, Images, MapPin, Search } from 'lucide-react'
import Link from 'next/link'
import type { CSSProperties } from 'react'
import { Model, type ModelName } from '@/components/art/model'
import { RatingLine } from '@/components/public/stars'
import { offerPrice } from '@/components/public/trades'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { directoryPath } from '@/lib/domain/directory'
import { deriveAccent } from '@/lib/domain/theme'
import { showDate } from '@/lib/domain/time'
import type { Translate } from '@/lib/i18n'
import type { Dealer, Professional, searchDealers } from '@/lib/server/public'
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
  const origin = originOf(d.host)
  return (
    <li className="card lift relative flex flex-col overflow-hidden rounded-xl px-5 pb-5">
      <Top d={d} models={d.role === 'developer' ? ['project', 'apartment'] : ['villa', 'house', 'apartment', 'farmhouse', 'shop']} />
      <div className="flex items-start gap-4">
        <Face d={d} origin={origin} />
        <div className="min-w-0 flex-1">
          <h3 className="text-xl leading-tight font-bold wrap-anywhere"><a href={origin} className="after:absolute after:inset-0">{d.name}</a></h3>
          <Where places={d.places} t={t} />
          <RatingLine rating={d.rating} t={t} className="mt-2" />
        </div>
      </div>
      {d.role === 'developer' && <p className="mt-4"><Chip tone="accent" className="font-semibold">{t('dealers.developer')}</Chip></p>}
      <Checked d={d} t={t} platform={platform} />
      <p className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-4 font-semibold whitespace-nowrap"><span className="tnum flex items-center gap-1.5"><Building2 className="size-4.5 text-ink-soft" aria-hidden />{t('dealers.live', { n: d.live })}</span><span className="flex items-center gap-1.5 text-accent-text">{t('dealers.open')}<ExternalLink className="size-4.5" aria-hidden /></span></p>
    </li>
  )
}

/** A model in the light of the business's own colour, always the same one for the same business. It is decoration, not one of their properties. */
const Top = ({ d, models }: { d: Pick<Dealer, 'name' | 'accent'>; models: ModelName[] }) => (
  <div aria-hidden className="stage relative -mx-5 mb-5 h-40 overflow-hidden" style={{ '--glow': d.accent } as CSSProperties}><Model name={models[[...d.name].reduce((n, c) => n + c.charCodeAt(0), 0) % models.length]!} className="zoom absolute inset-0 size-full p-1" /></div>
)
const Face = ({ d, origin }: { d: Pick<Dealer, 'name' | 'logo' | 'version' | 'accent'>; origin: string }) => {
  const look = deriveAccent(d.accent, 'light')
  return d.logo ? <img src={`${origin}/media/logo/480?v=${d.version}`} alt="" loading="lazy" className="size-14 shrink-0 rounded-md bg-surface object-contain" />
    : <span className="grid size-14 shrink-0 place-items-center rounded-md text-2xl font-extrabold" style={{ background: look.accent, color: look.onAccent }} aria-hidden>{[...d.name][0]}</span>
}
const Where = ({ places, t }: { places: Dealer['places']; t: Translate }) => places.length > 0 && <p className="mt-1 flex items-start gap-1.5 leading-snug text-ink-soft"><MapPin className="mt-0.5 size-4.5 shrink-0 text-accent-text" aria-hidden />{places.map((p) => t.place(p)).join(', ')}</p>
const Checked = ({ d, t, platform }: { d: Pick<Dealer, 'checks' | 'verifiedOn'>; t: Translate; platform: string }) => d.checks.length > 0 && d.verifiedOn && <div className="mt-4"><Verified t={t} /><p className="mt-1.5 leading-snug text-ink-soft">{t('dealers.verifiedBy', { platform, date: showDate(d.verifiedOn, t.lang), list: d.checks.map((c) => t(`dealers.check.${c}`)).join(', ') })}</p></div>

/** One contractor, designer or adviser, with a few of their own prices. The card leads to their own website. */
export function ProfessionalCard({ person: d, t, platform }: { person: Professional; t: Translate; platform: string }) {
  const origin = originOf(d.host)
  return (
    <li className="card lift relative flex flex-col overflow-hidden rounded-xl px-5 pb-5">
      <Top d={d} models={['room', 'build-3', 'build-2', 'house']} />
      <div className="flex items-start gap-4"><Face d={d} origin={origin} /><div className="min-w-0 flex-1"><h3 className="text-xl leading-tight font-bold wrap-anywhere"><a href={origin} className="after:absolute after:inset-0">{d.name}</a></h3><Where places={d.places} t={t} /><RatingLine rating={d.rating} t={t} className="mt-2" /></div></div>
      <ul className="mt-4 flex flex-wrap gap-1.5">{d.trades.map((x) => <li key={x.name_en}><Chip tone="accent" className="font-semibold">{t.place(x)}</Chip></li>)}</ul>
      {d.offerings.length > 0 && <ul className="mt-4 divide-y divide-line border-t border-line">{d.offerings.map((o, i) => <li key={i} className="flex flex-wrap justify-between gap-x-4 py-2 leading-snug"><span>{o.name}</span><span className="tnum font-semibold">{offerPrice(o, t)}</span></li>)}</ul>}
      <Checked d={d} t={t} platform={platform} />
      <p className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-4 font-semibold whitespace-nowrap"><span className="tnum flex items-center gap-1.5">{d.works > 0 && <><Images className="size-4.5 text-ink-soft" aria-hidden />{t('pros.works', { n: d.works })}</>}</span><span className="flex items-center gap-1.5 text-accent-text">{t('dealers.open')}<ExternalLink className="size-4.5" aria-hidden /></span></p>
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
