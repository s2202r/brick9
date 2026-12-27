import { cn } from '@/lib/utils'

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

/** A row of buildings under the sky, morning or evening with the theme. It stands behind the title of every page, so the whole product is one town. Plain SVG, sent with the page. */
export function Skyline({ name, className }: { name: string; className?: string }) {
  const seed = [...name].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7)
  const near = row(seed, [44, 46], [70, 104], 10)
  // One of them is lit, like a listing in the town of the home page.
  const lit = near.filter(([x]) => x > W * 0.7 && x < W * 0.86).toSorted((a, b) => b[2] - a[2])[0] ?? near.at(-3)!
  const rest = near.filter((h) => h !== lit)
  return (
    <svg aria-hidden viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMaxYMax slice" className={cn('skyline', className)}>
      <defs>
        <pattern id="panes" width="33" height="48" patternUnits="userSpaceOnUse"><path d="M4 6h5v7H4zM15 6h5v7h-5zM26 22h5v7h-5zM4 38h5v7H4zM15 38h5v7h-5z" fill="var(--pane-on)" /><path d="M26 6h5v7h-5zM4 22h5v7H4zM15 22h5v7h-5zM26 38h5v7h-5z" fill="var(--pane-off)" /></pattern>
        <linearGradient id="beam" x1="0" y1="1" x2="0" y2="0"><stop stopColor="var(--glow)" stopOpacity=".5" /><stop offset="1" stopColor="var(--glow)" stopOpacity="0" /></linearGradient>
      </defs>
      <circle cx={W * 0.62} cy={H * 0.5} r={150} fill="var(--sun)" />
      <path d={draw(row(seed + 300, [30, 40], [110, 130], 2))} fill="var(--city-far)" />
      <path d={draw(row(seed + 600, [36, 44], [90, 112], 6))} fill="var(--city-mid)" />
      <rect x={lit[0] - 4} y={0} width={lit[1] + 8} height={H} fill="url(#beam)" />
      {[rest, [lit]].map((list, i) => <g key={i}><path d={draw(list)} fill={i ? 'var(--accent)' : 'var(--city-near)'} stroke={i ? 'var(--glow)' : 'none'} strokeWidth={2} /><path d={list.map(([x, w, h]) => `M${x + 4} ${H}V${H - h + 6}h${w - 8}V${H}z`).join('')} fill="url(#panes)" className={i ? 'glow' : undefined} /></g>)}
      <path d={Array.from({ length: 34 }, (_, i) => { const [x, r] = [i * 37 + chance(seed + i) * 22, 6 + chance(seed + i + 7) * 8]; return `M${(x - r).toFixed(0)} ${H}a${r.toFixed(0)} ${(r * 1.5).toFixed(0)} 0 0 1 ${(2 * r).toFixed(0)} 0z` }).join('')} fill="var(--city-tree)" />
    </svg>
  )
}
