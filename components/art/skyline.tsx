'use client'
import { cn } from '@/lib/utils'
import type { Place } from '@/lib/domain/scene'
import { usePlace } from './scene'

/** The same row of houses for the same name. */
const chance = (n: number) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x) }
const [W, H] = [1200, 260]
type House = [x: number, w: number, h: number]
/** Low on the left, where words stand, and tall on the right. */
function row(seed: number, widths: [number, number], heights: [number, number], gap: number): House[] {
  const houses: House[] = []
  for (let x = -10, i = 0; x < W; i++) {
    const w = Math.round(widths[0] + chance(seed + i) * widths[1])
    const swell = 0.35 + 0.65 * Math.max(0, x / W) ** 1.3
    houses.push([x, w, Math.round((heights[0] + chance(seed + i + 50) * heights[1]) * swell)])
    x += w + Math.round(chance(seed + i + 90) * gap)
  }
  return houses
}
const draw = (houses: House[]) => houses.map(([x, w, h], i) => (i % 3 === 1 && w > 34 ? `M${x} ${H}V${H - h}h${w * 0.2}v-10h${w * 0.6}v10h${w * 0.2}V${H}z` : i % 5 === 2 ? `M${x} ${H}V${H - h}l${w / 2}-14l${w / 2} 14V${H}z` : `M${x} ${H}V${H - h}h${w}V${H}z`)).join('')

type Hill = { at: number; peaks: number; high: number; low: number; sharp?: boolean; hole?: boolean }
/** The upper edge of hills, dunes or mountains, as points from left to right. A hole keeps the middle low, like a valley. */
const edge = (seed: number, { peaks, high, low, hole }: Hill) => Array.from({ length: peaks * 2 + 1 }, (_, i) => {
  const x = (i / (peaks * 2)) * (W + 80) - 40
  const h = i % 2 ? high * (0.72 + chance(seed + i) * 0.4) : low + chance(seed + i) * (high - low) * 0.35
  return [x, H - h * (hole ? 0.3 + 1.1 * Math.abs(x / W - 0.55) ** 0.8 * 1.5 : 0.62 + 0.5 * (x / W))] as const
})
const land = (points: readonly (readonly [number, number])[], sharp?: boolean) => `M${points[0]![0].toFixed(0)} ${H + 2}${points.map(([x, y], i) => { const b = points[i - 1]; return sharp || !b ? `L${x.toFixed(0)} ${y.toFixed(0)}` : `C${((b[0] + x) / 2).toFixed(0)} ${b[1].toFixed(0)} ${((b[0] + x) / 2).toFixed(0)} ${y.toFixed(0)} ${x.toFixed(0)} ${y.toFixed(0)}` }).join('')}L${points.at(-1)![0].toFixed(0)} ${H + 2}z`
/** Snow on the peaks: a jagged cap under each. */
const caps = (points: readonly (readonly [number, number])[]) => points.map(([x, y], i) => { const [a, b] = [points[i - 1], points[i + 1]]; if (i % 2 === 0 || !a || !b) return ''; const at = (p: readonly [number, number], t: number) => `${(x + (p[0] - x) * t).toFixed(0)} ${(y + (p[1] - y) * t).toFixed(0)}`; return `M${x.toFixed(0)} ${y.toFixed(0)}L${at(a, 0.38)}l9 -7l8 11l10 -9l9 8L${at(b, 0.36)}z` }).join('')
/** The side of each peak that the light does not reach. */
const shades = (points: readonly (readonly [number, number])[]) => points.map(([x, y], i) => { const b = points[i + 1]; return i % 2 && b ? `M${x.toFixed(0)} ${y.toFixed(0)}L${b[0].toFixed(0)} ${b[1].toFixed(0)}L${(x + (b[0] - x) * 0.3).toFixed(0)} ${(b[1] + 14).toFixed(0)}l-10 -${((b[1] - y) * 0.45).toFixed(0)}z` : '' }).join('')
const LAND: Record<Place['land'], Hill[]> = {
  city: [], peaks: [{ at: 1, peaks: 4, high: 262, low: 104, sharp: true }, { at: 3, peaks: 7, high: 176, low: 84, sharp: true }, { at: 2, peaks: 6, high: 84, low: 52 }],
  mountains: [{ at: 1, peaks: 6, high: 236, low: 96, sharp: true }, { at: 2, peaks: 5, high: 128, low: 70 }], valley: [{ at: 1, peaks: 7, high: 190, low: 90, sharp: true }, { at: 2, peaks: 4, high: 215, low: 120, hole: true }],
  forest: [{ at: 1, peaks: 4, high: 176, low: 110 }, { at: 2, peaks: 5, high: 128, low: 84 }], desert: [{ at: 1, peaks: 4, high: 150, low: 60 }, { at: 2, peaks: 3, high: 98, low: 34 }],
}
const LOW: Record<Place['land'], number> = { city: 1, mountains: 0.6, peaks: 0.55, valley: 0.62, forest: 0.55, desert: 0.52 }

/** A row of buildings under the sky, morning or evening with the theme. It stands behind the title of every page, so the whole product is one town. Plain SVG, sent with the page. */
export function Skyline({ name, part = 'head', place, className }: { name: string; part?: 'home' | 'head'; place?: Place; className?: string }) {
  const own = usePlace(part)
  const { land: kind, weather } = place ?? own
  const k = LOW[kind]
  const [firs, sandy, hills] = [kind === 'mountains' || kind === 'peaks' || kind === 'forest', kind === 'desert', LAND[kind]]
  const seed = [...name].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7)
  const near = row(seed, [44, 46], [70 * k, 104 * k], kind === 'city' ? 10 : 46)
  // One of them is lit, like a listing in the town of the home page.
  const lit = near.filter(([x]) => x > W * 0.7 && x < W * 0.86).toSorted((a, b) => b[2] - a[2])[0] ?? near.at(-3)!
  const rest = near.filter((h) => h !== lit)
  return (
    <svg aria-hidden data-land={kind} data-weather={weather} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMaxYMax slice" className={cn('skyline', className)}>
      <defs>
        <pattern id="panes" width="33" height="48" patternUnits="userSpaceOnUse"><path d="M4 6h5v7H4zM15 6h5v7h-5zM26 22h5v7h-5zM4 38h5v7H4zM15 38h5v7h-5z" fill="var(--pane-on)" /><path d="M26 6h5v7h-5zM4 22h5v7H4zM15 22h5v7h-5zM26 38h5v7h-5z" fill="var(--pane-off)" /></pattern>
        <linearGradient id="beam" x1="0" y1="1" x2="0" y2="0"><stop stopColor="var(--glow)" stopOpacity=".5" /><stop offset="1" stopColor="var(--glow)" stopOpacity="0" /></linearGradient>
      </defs>
      <circle cx={W * 0.62} cy={H * 0.5} r={150} fill="var(--sun)" />
      {hills.map((h, i) => { const points = edge(seed + h.at * 40, h); return <g key={h.at}><path d={land(points, h.sharp)} fill={i === hills.length - 1 ? 'var(--hill)' : 'var(--hill-far)'} opacity={kind === 'peaks' && i === 1 ? 0.85 : 1} />{kind === 'peaks' && h.sharp && <path d={shades(points)} fill="var(--city-near)" opacity={0.35} />}{h.sharp && kind !== 'peaks' && <path d={caps(points)} fill="var(--cap)" />}</g> })}
      {kind === 'city' && <><path d={draw(row(seed + 300, [30, 40], [110, 130], 2))} fill="var(--city-far)" /><path d={draw(row(seed + 600, [36, 44], [90, 112], 6))} fill="var(--city-mid)" /></>}
      <rect x={lit[0] - 4} y={0} width={lit[1] + 8} height={H} fill="url(#beam)" />
      {[rest, [lit]].map((list, i) => <g key={i}><path d={draw(list)} fill={i ? 'var(--accent)' : 'var(--city-near)'} stroke={i ? 'var(--glow)' : 'none'} strokeWidth={2} /><path d={list.map(([x, w, h]) => `M${x + 4} ${H}V${H - h + 6}h${w - 8}V${H}z`).join('')} fill="url(#panes)" className={i ? 'glow' : undefined} /></g>)}
      <path d={Array.from({ length: firs ? 62 : sandy ? 9 : 34 }, (_, i) => {
        const [x, r] = [firs ? i * 20 + chance(seed + i) * 14 : i * (sandy ? 140 : 37) + chance(seed + i) * 22, 6 + chance(seed + i + 7) * 8]
        return firs ? `M${(x - r).toFixed(0)} ${H}l${r.toFixed(0)}-${(r * 4.4).toFixed(0)}l${r.toFixed(0)} ${(r * 4.4).toFixed(0)}z` : `M${(x - r).toFixed(0)} ${H}a${r.toFixed(0)} ${(r * 1.5).toFixed(0)} 0 0 1 ${(2 * r).toFixed(0)} 0z`
      }).join('')} fill="var(--city-tree)" />
      {weather === 'rain' && <path d={Array.from({ length: 150 }, (_, i) => `M${(chance(i) * W).toFixed(0)} ${(chance(i + 200) * H).toFixed(0)}l-3 17`).join('')} stroke="var(--fall)" strokeWidth={1.3} opacity={0.55} />}
      {weather === 'mist' && [0.52, 0.74, 0.95].map((y, i) => <path key={y} d={land(edge(seed + 70 + i, { at: 0, peaks: 4, high: H * (1 - y) + 34, low: H * (1 - y) + 6 }))} fill="var(--sky-low)" opacity={0.42} />)}
      {weather === 'snow' && <path d={Array.from({ length: 130 }, (_, i) => `M${(chance(i) * W).toFixed(0)} ${(chance(i + 200) * H).toFixed(0)}h.1`).join('')} stroke="#fff" strokeWidth={4.4} strokeLinecap="round" opacity={0.9} />}
    </svg>
  )
}
