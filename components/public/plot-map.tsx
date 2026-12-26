'use client'
import Link from 'next/link'
import { useState } from 'react'
import type { MapGroup, MapTile } from '@/lib/domain/search'
import { useT } from '@/lib/i18n/client'
import { cn } from '@/lib/utils'

export type MapPlot = { code: string; href: string; price: string; size: string; area: string }

/**
 * Where the plots lie, north up, on street map pictures from OpenStreetMap. The points are already moved 300 to 800 m,
 * so nothing exact can leak. Without the pictures the grid and the distances still show.
 */
export function PlotMap({ groups, widthM, tiles, plots }: { groups: MapGroup[]; widthM: number; tiles: MapTile[]; plots: MapPlot[] }) {
  const t = useT()
  const [open, setOpen] = useState(0)
  const by = new Map(plots.map((p) => [p.code, p]))
  const chosen = (groups[open]?.codes ?? []).map((c) => by.get(c)).filter((p) => p !== undefined)
  const scaleKm = [0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500].findLast((km) => (km * 1000) / widthM <= 0.4) ?? 0.5
  return (
    <div className="gap-5 lg:grid lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <div className="card grid-field relative aspect-square overflow-hidden bg-night!">
        <div aria-hidden className="map-pictures absolute inset-0">
          {tiles.map((p) => <img key={`${p.x}/${p.y}`} src={`https://tile.openstreetmap.org/${p.z}/${p.x}/${p.y}.png`} alt="" referrerPolicy="strict-origin-when-cross-origin" draggable={false} onError={(e) => { e.currentTarget.hidden = true }} className="absolute max-w-none" style={{ left: `${p.left}%`, top: `${p.top}%`, width: `${p.size + 0.1}%`, height: `${p.size + 0.1}%` }} />)}
        </div>
        {groups.map((g, i) => {
          const first = by.get(g.codes[0]!)
          return (
            <button key={g.codes[0]} type="button" onClick={() => setOpen(i)} aria-pressed={i === open} style={{ left: `clamp(3.4rem, ${g.x}%, calc(100% - 3.4rem))`, top: `clamp(1.6rem, ${g.y}%, calc(100% - 4.75rem))` }}
              className={cn('press tnum absolute grid min-h-11 min-w-11 -translate-1/2 place-items-center rounded-full border-2 px-3 text-base leading-tight font-bold whitespace-nowrap shadow-lift', i === open ? 'z-10 border-accent bg-accent text-on-accent' : 'border-accent bg-surface text-ink')}>
              {g.codes.length > 1 ? t('find.found', { n: g.codes.length }) : first?.price}
            </button>
          )
        })}
        <div className="absolute bottom-3 left-3 w-full text-base font-medium text-ink"><span className="block h-1.5 border-x-2 border-b-2 border-ink" style={{ width: `${((scaleKm * 1000) / widthM) * 100}%` }} /><span className="tnum rounded-sm bg-surface/90 px-1.5">{t('find.km', { n: scaleKm })}</span></div>
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="absolute right-0 bottom-0 rounded-tl-md bg-surface/90 px-2 py-1 text-[0.75rem] text-ink underline">© OpenStreetMap</a>
      </div>
      <div className="mt-4 lg:mt-0" aria-live="polite">
        <ul className="panel">
          {chosen.map((p) => (
            <li key={p.code}><Link href={p.href} className="flex min-h-16 items-center justify-between gap-4 py-3"><span className="min-w-0 leading-snug"><span className="tnum block text-lg font-bold">{p.price}</span><span className="tnum block text-ink-soft">{p.size}, {p.area}</span></span><span className="text-ink-soft">{p.code.toUpperCase()}</span></Link></li>
          ))}
        </ul>
        <p className="mt-3 text-base text-ink-soft">{t('find.mapNote')}</p>
      </div>
    </div>
  )
}
