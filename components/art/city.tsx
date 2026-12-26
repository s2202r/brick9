'use client'
import Link from 'next/link'
import { useEffect, useRef, type CSSProperties, type PointerEvent } from 'react'
import type { PropertyType } from '@/lib/domain/types'

export type CityItem = { key: string; type: PropertyType; title?: string; detail?: string; href?: string }

/** Boxes of one property on its 100 x 100 lot: left, top, width, depth, height. Land has none; its boundary is lit instead. */
type Box = [number, number, number, number, number]
const SHAPES: Record<PropertyType, Box[]> = {
  plot: [],
  house: [[18, 18, 64, 64, 34], [18, 18, 40, 64, 58]],
  villa: [[8, 30, 84, 46, 26], [44, 14, 46, 62, 48]],
  floor: [[22, 14, 56, 72, 74]],
  apartment: [[20, 20, 60, 60, 172]],
  farmhouse: [[24, 30, 56, 34, 24]],
  shop: [[6, 26, 88, 48, 32]],
  office: [[14, 24, 72, 52, 122], [28, 34, 44, 32, 146]],
  warehouse: [[2, 10, 96, 80, 38]],
  project: [[4, 4, 36, 36, 150], [58, 8, 36, 36, 196], [30, 58, 40, 36, 118]],
}
const LOTS = [20, 140, 360, 480] as const
/** Lots that stay clear of one another and of a phone's edges, from the back to the front. A phone names only those on the lots marked for it. */
const PLACES = [[0, 0, true], [2, 0, true], [0, 2, true], [3, 1, false], [1, 3, false], [2, 2, true]] as const
const FILL = [0, 96, 64, 0, 82, 48, 0, 58, 54, 0, 40, 34, 0, 44, 30, 0]

const heightOf = (type: PropertyType) => Math.max(16, ...SHAPES[type].map((x) => x[4]))

const Block = ({ box: [x, y, w, d, h], on }: { box: Box; on?: boolean }) => {
  const long: CSSProperties = { left: 0, width: w, height: h, transformOrigin: 'top', transform: 'rotateX(90deg)' }
  const deep: CSSProperties = { top: 0, width: h, height: d, transformOrigin: 'left', transform: 'rotateY(-90deg)' }
  return (
    <div className={on ? 'city-box on' : 'city-box'} style={{ left: x, top: y, width: w, height: d }}>
      <i className="w" style={{ ...long, top: 0 }} /><i className="w" style={{ ...long, top: d }} /><i className="w" style={{ ...deep, left: 0 }} /><i className="w" style={{ ...deep, left: w }} />
      <i className="r" style={{ inset: 0, transform: `translateZ(${h}px)` }} />
    </div>
  )
}

/**
 * The broker's own listings as a small city that turns under the finger. Plain boxes and CSS, no 3D library, so it is light enough for a cheap phone.
 * Where a building stands says nothing about where the property is.
 */
export function City({ items, label, hint, className }: { items: CityItem[]; label?: string; hint?: string; className?: string }) {
  const ground = useRef<HTMLDivElement>(null)
  const spin = useRef(40)
  const drag = useRef<{ x: number; from: number; moved: boolean } | null>(null)
  const turn = (to: number) => { spin.current = to; ground.current?.style.setProperty('--spin', `${to}deg`) }

  // It turns into place once and then rests, so it neither distracts nor drains the battery.
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let frame = 0
    const start = performance.now()
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / 3200)
      if (drag.current) return
      turn(40 - 70 * (1 - p) ** 4)
      if (p < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [])

  const down = (e: PointerEvent) => { drag.current = { x: e.clientX, from: spin.current, moved: false } }
  const move = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current
    if (!d || e.buttons === 0) return
    if (!d.moved && Math.abs(e.clientX - d.x) < 6) return
    if (!d.moved) { d.moved = true; e.currentTarget.setPointerCapture(e.pointerId) }
    turn(d.from - (e.clientX - d.x) * 0.45)
  }
  // Tall ones stand at the back, so none hides another.
  const shown = items.slice(0, PLACES.length).toSorted((a, b) => heightOf(b.type) - heightOf(a.type)).map((item, i) => ({ item, place: PLACES[i]! }))
  const taken = new Set(shown.map(({ place }) => `${place[0]},${place[1]}`))

  return (
    <div role={label ? 'group' : undefined} aria-label={label} aria-hidden={label ? undefined : true} className={className}>
      <div className="city relative size-full select-none" onPointerDown={down} onPointerMove={move}
        onClickCapture={(e) => { if (drag.current?.moved) { e.preventDefault(); e.stopPropagation() } }} onDragStart={(e) => e.preventDefault()}>
        <div ref={ground} className="city-ground">
          <div className="city-floor" aria-hidden />
          <div aria-hidden className="city-road" style={{ left: 260, top: -120, width: 80, height: 840, '--dir': '90deg' } as CSSProperties}><span className="city-light y" style={{ left: 24, animation: 'run-y 7s linear infinite' }} /><span className="city-light y" style={{ left: 54, animation: 'run-y 9s linear 2s infinite reverse' }} /></div>
          <div aria-hidden className="city-road" style={{ top: 260, left: -120, height: 80, width: 840, '--dir': '0deg' } as CSSProperties}><span className="city-light" style={{ top: 24, animation: 'run-x 8s linear 1s infinite' }} /><span className="city-light" style={{ top: 54, animation: 'run-x 6s linear infinite reverse' }} /></div>
          {LOTS.flatMap((x, i) => LOTS.map((y, j) => {
            const h = FILL[i * 4 + j]!
            return !taken.has(`${i},${j}`) && h > 0 && <div key={`${i}${j}`} aria-hidden style={{ left: x, top: y, transformStyle: 'preserve-3d' }}><Block box={[14 + (j % 2) * 8, 16, 66 - (i % 2) * 14, 62, h]} /></div>
          }))}
          {shown.map(({ item, place: [a, b, phone] }) => {
            const boxes = SHAPES[item.type]
            const top = heightOf(item.type)
            const tag = <><b className="wide block text-[1.0625rem] leading-tight whitespace-nowrap">{item.title}</b>{item.detail && <span className="block text-[0.9375rem] leading-tight whitespace-nowrap text-on-night-soft">{item.detail}</span>}</>
            const box = 'cut tnum block min-h-11 rounded-md border border-(--glow) bg-night px-3 py-1.5 text-on-night'
            return (
              <div key={item.key} style={{ left: LOTS[a], top: LOTS[b], width: 100, height: 100, transformStyle: 'preserve-3d' }}>
                <div aria-hidden className="city-lot" style={{ inset: item.type === 'plot' ? 0 : -6 }} />
                {boxes.map((x) => <Block key={x.join()} box={x} on />)}
                {item.title && <div className={phone ? 'city-tag' : 'city-tag max-sm:hidden'} style={{ left: 50, top: 50, transform: `translate(-50%, -100%) translateZ(${top}px) rotateZ(calc(-1 * var(--spin, 40deg))) rotateX(-57deg) scale(calc(1 / var(--s)))` }}>
                  {item.href ? <Link href={item.href} draggable={false} className={`${box} hover:bg-accent hover:text-on-accent hover:[&_span]:text-on-accent`}>{tag}</Link> : <span className={box}>{tag}</span>}
                  <span aria-hidden className="mx-auto block h-4 w-px bg-(--glow)" />
                </div>}
              </div>
            )
          })}
        </div>
      </div>
      {hint && <p className="pointer-events-none relative px-4 pt-1 text-center lg:-mt-30 text-base text-on-night-soft">{hint}</p>}
    </div>
  )
}
