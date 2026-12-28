'use client'
import { Pause, Play } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { GROUPS } from '@/lib/domain/property'
import type { PropertyType } from '@/lib/domain/types'
import { cn } from '@/lib/utils'
import { City, type CityItem } from './city'
import { townFocus } from './town-focus'
import type { Town as Running } from './town-scene'

type Words = { label: string; pause: string; play: string }
type Net = { saveData?: boolean; effectiveType?: string }

/** A weak phone, or one that saves data, gets the drawing made of plain boxes. */
const strong = () => {
  const n = navigator as Navigator & { deviceMemory?: number; connection?: Net }
  if (matchMedia('(pointer: coarse)').matches && navigator.hardwareConcurrency <= 4) return false
  return !(n.connection?.saveData || /2g|3g/.test(n.connection?.effectiveType ?? '') || (n.deviceMemory ?? 8) <= 2)
}

/**
 * A 3D town that builds itself behind the first words of a home page. The dealer's own listings stand in it, lit; the search lights the kind the visitor picks.
 * The 3D library arrives after the page can be used. Where a building stands says nothing about where the property is.
 */
export function Town({ items, words, backed, wideOnly, className }: { items: CityItem[]; words?: Words; /** Something is drawn behind it already, so a weak phone needs no boxes. */ backed?: boolean; /** For screens opened many times a day: 3D only where there is room for it. */ wideOnly?: boolean; className?: string }) {
  const host = useRef<HTMLDivElement>(null)
  const town = useRef<Running | null>(null)
  const tags = useRef<(HTMLDivElement | null)[]>([])
  const pull = useRef<{ x: number; far: boolean } | null>(null)
  const [kind, setKind] = useState<'wait' | 'town' | 'boxes'>('wait')
  const [playing, setPlaying] = useState(true)
  const kinds = items.map((x) => x.key + x.type).join()

  useEffect(() => {
    // A phone that got the plain drawing has no place for the town, also when the page brings in new listings.
    const el = host.current
    if (!el) return
    let gone = false
    const flat = () => { if (!gone) { town.current?.dispose(); town.current = null; setKind('boxes') } }
    const focus = () => { const g = townFocus.get(); town.current?.focus(g && ((x: PropertyType) => (GROUPS[g] as readonly PropertyType[]).includes(x))) }
    const start = async () => {
      if (!strong() || (wideOnly && !matchMedia('(min-width: 1024px)').matches)) return flat()
      // Everything the page needs comes first.
      if (document.readyState !== 'complete') await new Promise((done) => addEventListener('load', done, { once: true }))
      if (gone) return
      try {
        const { startTown } = await import('./town-scene')
        // Building it waits for a quiet moment, so the page answers taps first.
        await new Promise<void>((done) => { if ('requestIdleCallback' in window) requestIdleCallback(() => done(), { timeout: 2500 }); else setTimeout(done, 300) })
        if (gone) return
        const section = el.closest('section')
        town.current = startTown(el, {
          items: items.map((x, i) => ({ type: x.type, tag: tags.current[i] ?? null })), rest: !words, calm: matchMedia('(prefers-reduced-motion: reduce)').matches,
          gap: section?.querySelector('[data-town-gap]') ?? null, avoid: [...(section?.querySelectorAll('[data-town-avoid]') ?? [])], onFail: flat,
        })
        focus()
        setKind('town')
      } catch { flat() }
    }
    let begun = false
    const watch = new IntersectionObserver(([e]) => {
      if (e!.isIntersecting && !begun) { begun = true; void start() }
      town.current?.show(e!.isIntersecting)
    })
    watch.observe(el)
    const stop = townFocus.subscribe(focus)
    return () => { gone = true; watch.disconnect(); stop(); town.current?.dispose(); town.current = null }
    // The listings are told apart by `kinds`; a new array with the same ones is the same town.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kinds])

  const down = (e: PointerEvent) => { pull.current = { x: e.clientX, far: false } }
  const move = (e: PointerEvent<HTMLElement>) => {
    const p = pull.current
    if (e.pointerType === 'mouse' && e.buttons === 0) { const b = e.currentTarget.getBoundingClientRect(); town.current?.lean(((e.clientX - b.left) / b.width) * 2 - 1); return }
    if (!p || e.buttons === 0) return
    const by = e.clientX - p.x
    if (!p.far && Math.abs(by) < 6) return
    if (!p.far) { p.far = true; e.currentTarget.setPointerCapture(e.pointerId) }
    p.x = e.clientX
    town.current?.drag(-by * 0.005)
  }
  const named = items.some((x) => x.title)
  if (kind === 'boxes' && backed) return null
  if (kind === 'boxes') return <City items={items} label={words?.label} className={cn('town-boxes', className)} />
  return (
    <div ref={host} role={named && words ? 'group' : undefined} aria-label={named ? words?.label : undefined} aria-hidden={named && words ? undefined : true} data-ready={kind === 'town'} className={cn('town overflow-hidden select-none', className)}
      onPointerDown={down} onPointerMove={move} onClickCapture={(e) => { if (pull.current?.far) { pull.current = null; e.preventDefault(); e.stopPropagation() } }} onDragStart={(e) => e.preventDefault()}>
      {items.map((item, i) => {
        if (!item.title) return null
        const tag = <><b className="wide block text-[1rem] leading-tight whitespace-nowrap">{item.title}</b>{item.detail && <span className="block text-[0.875rem] leading-tight whitespace-nowrap text-on-night-soft">{item.detail}</span>}</>
        const box = 'cut tnum block min-h-11 rounded-md border border-(--glow) bg-night px-3 py-1.5 text-on-night shadow-lift'
        return (
          <div key={item.key} ref={(e) => { tags.current[i] = e }} data-on="false" className="town-tag">
            {item.href ? <Link href={item.href} draggable={false} className={cn(box, 'transition-colors hover:bg-accent hover:text-on-accent hover:[&_span]:text-on-accent')}>{tag}</Link> : <span className={box}>{tag}</span>}
            <span aria-hidden className="mx-auto block h-(--pole) w-px translate-x-(--off) bg-(--glow)" />
          </div>
        )
      })}
      {kind === 'town' && words && <button type="button" onClick={() => { town.current?.play(!playing); setPlaying(!playing) }} aria-label={playing ? words.pause : words.play} className="town-pause absolute right-3 z-10 size-11 place-items-center rounded-full bg-night/70 text-on-night lg:right-8">{playing ? <Pause className="size-5" aria-hidden /> : <Play className="size-5" aria-hidden />}</button>}
    </div>
  )
}
