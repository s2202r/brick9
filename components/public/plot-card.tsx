import Link from 'next/link'
import { PlotPlan } from '@/components/plot/plot-plan'
import { formatPriceShort } from '@/lib/domain/money'
import { feet, plotPath, type PublicPlot } from '@/lib/domain/search'
import type { Translate } from '@/lib/i18n'
import { AddToVisit } from './tray'

export const sizeText = (p: Pick<PublicPlot, 'size' | 'unit'>, t: Translate) => `${p.size.toLocaleString('en-IN')} ${t.place(p.unit)}`
export const trayPlot = (p: PublicPlot) => ({ code: p.code, size: p.size < 10_000 ? String(Math.round(p.size)) : '' })

/** A plot in a list: the photo if there is one, else its plan drawn to the same scale as its neighbours. */
export function PlotCard({ plot: p, t, showCity, eager }: { plot: PublicPlot; t: Translate; showCity?: boolean; eager?: boolean }) {
  const facts = [p.roadM && t('plot.road', { n: feet(p.roadM) }), p.facing && t(`facing.${p.facing}`)].filter(Boolean).join(' · ')
  return (
    <li className="card relative flex overflow-hidden sm:flex-col">
      <div className="relative w-[36%] shrink-0 self-stretch overflow-hidden sm:aspect-[4/3] sm:w-full">
        {p.photo
          ? <img src={`/media/${p.photo}/480`} srcSet={`/media/${p.photo}/480 480w, /media/${p.photo}/960 960w`} sizes="(min-width: 640px) 24rem, 36vw" alt="" loading={eager ? 'eager' : 'lazy'} className="absolute inset-0 size-full object-cover" />
          : <PlotPlan {...p} className="absolute inset-0 size-full" />}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1 p-4">
        <h3 className="tnum wide text-2xl leading-tight font-extrabold">
          <Link href={plotPath(p)} className="after:absolute after:inset-0">{formatPriceShort(p.pricePaise, { lakh: t('unit.lakh'), crore: t('unit.crore') })}<span className="sr-only">, {p.code.toUpperCase()}</span></Link>
        </h3>
        <p className="tnum leading-snug font-semibold">{sizeText(p, t)}</p>
        <p className="leading-snug text-ink-soft">{t.place(p.area)}{showCity && `, ${t.place(p.city)}`}</p>
        {facts && <p className="tnum leading-snug text-ink-soft">{facts}</p>}
        <div className="relative z-[1] mt-auto pt-2"><AddToVisit plot={trayPlot(p)} /></div>
      </div>
    </li>
  )
}

export const cardGrid = 'grid gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5'
