import { MapPin } from 'lucide-react'
import Link from 'next/link'
import { Chip } from '@/components/ui/chip'
import { priceText, stageTone, whatText } from '@/lib/domain/property'
import { plotPath, type PublicPlot } from '@/lib/domain/search'
import type { Translate } from '@/lib/i18n'
import { PropertyPicture } from './property-picture'
import { shortSpecs } from './specs'
import { AddToVisit } from './tray'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export const trayPlot = (p: PublicPlot) => ({ code: p.code, size: p.type === 'plot' && p.size < 10_000 ? String(Math.round(p.size)) : '' })
export const typesText = (p: PublicPlot, t: Translate) => p.unitTypes.map((x) => t(`type.${x}`)).join(', ')

/** One property in a list. The whole card is the link; the button on it is its own. */
export function PlotCard({ plot: p, t, showCity, eager, dealer }: { plot: PublicPlot; t: Translate; showCity?: boolean; eager?: boolean; /** On the platform's website: whose it is. The card then leads to that dealer's own site. */ dealer?: { name: string; origin: string; badge?: ReactNode } }) {
  const specs = shortSpecs(p, t)
  return (
    <li className="card lift relative flex flex-col overflow-hidden rounded-xl">
      <div className="relative aspect-[4/3] overflow-hidden">
        <div className="zoom absolute inset-0"><PropertyPicture plot={p} origin={dealer?.origin} eager={eager} sizes="(min-width: 1024px) 25rem, (min-width: 640px) 46vw, 94vw" /></div>
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5 pr-12">
          <Chip className="bg-surface font-semibold shadow-soft">{t(`type.${p.type}`)}</Chip>
          {p.forRent && <Chip tone="accent" className="font-semibold shadow-soft">{t('offer.rent')}</Chip>}
          {p.stage && <Chip tone={stageTone(p.stage)} className="font-semibold shadow-soft">{t(`stage.${p.stage}`)}</Chip>}
        </div>
      </div>
      <div className="flex min-w-0 flex-1 flex-col p-4">
        <h3 className="tnum wide text-[1.25rem] leading-tight font-extrabold">
          <Link href={(dealer?.origin ?? '') + plotPath(p)} className="after:absolute after:inset-0">{priceText(p, t)}<span className="sr-only">, {p.code.toUpperCase()}</span></Link>
        </h3>
        <p className="tnum mt-1 text-lg leading-snug font-semibold">{whatText(p, t)}</p>
        {p.unitTypes.length > 0 && <p className="leading-snug text-ink-soft">{typesText(p, t)}</p>}
        {p.project && <p className="leading-snug text-ink-soft">{t('plot.inProject', { name: p.project.name })}</p>}
        <p className="mt-1.5 flex items-start gap-1.5 leading-snug text-ink-soft"><MapPin className="mt-0.5 size-4.5 shrink-0 text-accent-text" aria-hidden />{t.place(p.area)}{showCity && `, ${t.place(p.city)}`}</p>
        {specs.length > 0 && <ul className="tnum mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-line pt-3 font-medium">{specs.map(([Icon, text]) => <li key={text + Icon.displayName} className="flex items-center gap-1.5"><Icon className="size-4.5 text-ink-soft" aria-hidden />{text}</li>)}</ul>}
        {dealer ? <p className="mt-auto flex flex-wrap items-center gap-2 pt-4 leading-snug font-semibold">{dealer.name}{dealer.badge}</p> : <div className="relative z-[1] mt-auto pt-4"><AddToVisit plot={trayPlot(p)} /></div>}
      </div>
    </li>
  )
}

/** A project is shown larger, with its name on the picture. */
export function ProjectCard({ plot: p, t }: { plot: PublicPlot; t: Translate }) {
  return (
    <li className={cn(p.photo && 'deep', 'lift relative isolate flex aspect-[4/5] w-[84%] shrink-0 snap-start flex-col justify-end overflow-hidden rounded-xl border border-line bg-night text-on-night sm:aspect-[5/4] sm:w-[24rem]')}>
      <div className="zoom absolute inset-0 -z-10"><PropertyPicture plot={p} sizes="(min-width: 640px) 30rem, 84vw" /></div>
      <div className="absolute inset-0 -z-10 bg-linear-to-t from-night from-15% via-night/70 via-45% to-transparent to-75%" />
      {p.stage && <Chip tone={stageTone(p.stage)} className="absolute top-4 left-4 px-3 py-1 text-base font-bold shadow-soft">{t(`stage.${p.stage}`)}</Chip>}
      <div className="p-5 sm:p-7">
        <h3 className="text-3xl leading-tight font-extrabold"><Link href={plotPath(p)} className="after:absolute after:inset-0">{p.name}</Link></h3>
        <p className="mt-1 flex items-center gap-1.5 text-on-night-soft"><MapPin className="size-4.5 shrink-0" aria-hidden />{t.place(p.area)}, {t.place(p.city)}</p>
        {p.unitTypes.length > 0 && <p className="mt-2 font-medium">{typesText(p, t)}</p>}
        <p className="tnum mt-2 text-2xl font-extrabold">{priceText(p, t)}</p>
      </div>
    </li>
  )
}

export const cardGrid = 'grid gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-7'
