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
  // "3g" says nothing: a browser guesses it from a few slow answers and changes its mind a minute later. The town arrives after the page, so it can wait.
  if (n.connection?.saveData || /2g/.test(n.connection?.effectiveType ?? '')) return false
  // iPhones never tell their memory and all claim few processors, so those two only count together.
  const memory = n.deviceMemory ?? 8
  return memory > 2 && !(memory <= 4 && navigator.hardwareConcurrency <= 4 && matchMedia('(pointer: coarse)').matches)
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
    let tries = 0
    let later: ReturnType<typeof setTimeout> | undefined
    const flat = () => { if (!gone) { town.current?.dispose(); town.current = null; setKind('boxes') } }
    // The phone may take the graphics away, or the network lose a file. The drawing behind stands in while the town is tried again.
    const again = () => {
      if (gone) return
      town.current?.dispose(); town.current = null
      if (++tries > 3) return flat()
      setKind('wait')
      clearTimeout(later)
      later = setTimeout(() => { if (document.hidden) document.addEventListener('visibilitychange', () => void start(), { once: true }); else void start() }, tries * 1200)
    }
    const focus = () => { const g = townFocus.get(); town.current?.focus(g && ((x: PropertyType) => (GROUPS[g] as readonly PropertyType[]).includes(x))) }
    const start = async () => {
      if (!strong() || (wideOnly && !matchMedia('(min-width: 1024px)').matches)) return flat()
      setKind('wait')
      // Everything the page needs comes first.
      if (document.readyState !== 'complete') await new Promise((done) => { addEventListener('load', done, { once: true }); setTimeout(done, 4000) })
      if (gone) return
      try {
        const { startTown } = await import('./town-scene')
        // Building it waits for a quiet moment, so the page answers taps first.
        await new Promise<void>((done) => { if ('requestIdleCallback' in window) requestIdleCallback(() => done(), { timeout: 2500 }); else setTimeout(done, 300) })
        if (gone || town.current) return
        const section = el.closest('section')
        town.current = startTown(el, {
          items: items.map((x, i) => ({ type: x.type, tag: tags.current[i] ?? null })), rest: !words, calm: matchMedia('(prefers-reduced-motion: reduce)').matches,
          gap: section?.querySelector('[data-town-gap]') ?? null, avoid: [...(section?.querySelectorAll('[data-town-avoid]') ?? [])], onFail: again,
          // Only now may the drawing behind it leave.
          onReady: () => { if (!gone) setKind('town') },
        })
        focus()
        town.current.show(visible)
      } catch { again() }
    }
    let begun = false
    let visible = true
    const watch = new IntersectionObserver(([e]) => {
      visible = e!.isIntersecting
      if (visible && !begun) { begun = true; void start() }
      town.current?.show(visible)
    })
    watch.observe(el)
    const stop = townFocus.subscribe(focus)
    return () => { gone = true; clearTimeout(later); watch.disconnect(); stop(); town.current?.dispose(); town.current = null }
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
