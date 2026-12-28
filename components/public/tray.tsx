'use client'
import { Check, Plus } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useSyncExternalStore } from 'react'
import { PlotOutline } from '@/components/plot/plot-outline'
import { Button } from '@/components/ui/button'
import { hasOwnBar } from './site-bar'
import { useT } from '@/lib/i18n/client'

export type TrayPlot = { code: string; size: string }
const KEY = 'visit-plots'
export const TRAY_LIMIT = 3
const listeners = new Set<() => void>()
const NONE: TrayPlot[] = []
let raw: string | null = null
let held: TrayPlot[] = NONE

/** Kept on this phone. Storage belongs to one hostname, so two tenants never share a tray. */
function read(): TrayPlot[] {
  let now: string | null = null
  try { now = localStorage.getItem(KEY) } catch { return held }
  if (now === raw) return held
  raw = now
  try {
    const list: unknown = JSON.parse(now ?? '[]')
    held = (Array.isArray(list) ? list : []).filter((p): p is TrayPlot => typeof p?.code === 'string' && /^p-\d+$/.test(p.code) && typeof p.size === 'string').slice(0, TRAY_LIMIT)
  } catch { held = NONE }
  return held
}
export function saveTray(list: TrayPlot[]) {
  held = list
  raw = JSON.stringify(list)
  try { localStorage.setItem(KEY, raw) } catch { /* private window: the tray lasts until the page closes */ }
  listeners.forEach((l) => l())
}
const subscribe = (l: () => void) => { listeners.add(l); window.addEventListener('storage', l); return () => { listeners.delete(l); window.removeEventListener('storage', l) } }
export const useTray = () => useSyncExternalStore(subscribe, read, () => NONE)

const bookHref = (tray: TrayPlot[]) => `/book?plots=${tray.map((p) => p.code).join(',')}`
const toggle = (tray: TrayPlot[], plot: TrayPlot) => saveTray(tray.some((p) => p.code === plot.code) ? tray.filter((p) => p.code !== plot.code) : [...tray, plot].slice(0, TRAY_LIMIT))

/** On a card in a list. */
export function AddToVisit({ plot }: { plot: TrayPlot }) {
  const t = useT()
  const tray = useTray()
  const on = tray.some((p) => p.code === plot.code)
  const full = !on && tray.length >= TRAY_LIMIT
  return (
    <Button size="sm" variant={on ? 'primary' : 'secondary'} aria-pressed={on} aria-disabled={full} onClick={() => toggle(tray, plot)}>
      {on ? <Check /> : <Plus />}{t(on ? 'plot.added' : full ? 'tray.full' : 'plot.addToVisit')}<span className="sr-only">, {plot.code.toUpperCase()}</span>
    </Button>
  )
}

function Boxes({ tray }: { tray: TrayPlot[] }) {
  const t = useT()
  return (
    <ul className="flex gap-1" aria-label={t('tray.title')}>
      {[0, 1, 2].map((i) => <li key={i}><PlotOutline className="size-11" state={tray[i] ? 'selected' : 'empty'} label={tray[i]?.size} /></li>)}
    </ul>
  )
}

/** The bar that follows a visitor once they have chosen a plot. */
export function TrayBar() {
  const t = useT()
  const tray = useTray()
  const path = usePathname()
  // A plot page has its own bar, and nothing should cover the booking form.
  if (tray.length === 0 || /^\/my-visit(\/|$)/.test(path) || hasOwnBar(path)) return null
  return (
    <>
      <div className="h-24" />
      <section aria-label={t('tray.title')} className="sheet-in fixed inset-x-0 bottom-0 z-20 border-t border-line max-sm:inset-x-3 max-sm:rounded-xl max-sm:border bg-surface pt-2.5 pb-safe shadow-lift max-sm:bottom-[calc(max(env(safe-area-inset-bottom),0.625rem)+4.375rem)] max-sm:pb-2.5">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 lg:px-8">
          <Boxes tray={tray} />
          <p className="tnum hidden font-semibold sm:block" aria-live="polite">{t('tray.count', { n: tray.length })}</p>
          <Button asChild className="ml-auto"><Link href={bookHref(tray)}>{t('tray.book')}</Link></Button>
        </div>
      </section>
    </>
  )
}

/** The main action of a plot page. */
export function PlotActions({ plot }: { plot: TrayPlot }) {
  const t = useT()
  const tray = useTray()
  const on = tray.some((p) => p.code === plot.code)
  const full = !on && tray.length >= TRAY_LIMIT
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <Boxes tray={tray} />
        <p className={!on && !full && tray.length > 0 ? 'sr-only' : 'leading-snug'}>
          <span className="block font-semibold">{t('tray.title')}</span>
          <span className="tnum block text-base text-ink-soft" aria-live="polite">{t('tray.count', { n: tray.length })}</span>
        </p>
        {!on && !full && tray.length > 0 && <Button asChild variant="quiet" size="sm" className="ml-auto"><Link href={bookHref(tray)}>{t('tray.book')}</Link></Button>}
        {on && <Button variant="quiet" size="sm" className="ml-auto" onClick={() => toggle(tray, plot)}>{t('plot.remove')}</Button>}
      </div>
      {on || full
        ? <Button asChild block size="lg"><Link href={bookHref(tray)}>{t('tray.book')}</Link></Button>
        : <Button block size="lg" onClick={() => toggle(tray, plot)}>{t('plot.addToVisit')}</Button>}
      {full && <p className="text-base text-ink-soft">{t('tray.fullHelp')}</p>}
      <span className="sr-only" role="status">{on && t('plot.added')}</span>
    </div>
  )
}
