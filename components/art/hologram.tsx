import type { PropertyType } from '@/lib/domain/types'
import { cn } from '@/lib/utils'

/* A property as a lit model on a grid. It shows the kind of thing and, for land, its true shape. It never pretends to be a photo. */
type P3 = [number, number, number]
const iso = ([x, y, z]: P3): string => `${((x - y) * 0.866).toFixed(1)},${((x + y) * 0.5 - z).toFixed(1)}`
const poly = (points: P3[]) => points.map(iso).join(' ')
/** x, y, z, width, depth, height; then window columns on each side and rows. */
type Box = [number, number, number, number, number, number, number?, number?, number?]

function Solid({ box: [x, y, z, w, d, h, cw = 0, cd = 0, rows = 0], seed }: { box: Box; seed: number }) {
  const [X, Y, Z] = [x + w, y + d, z + h]
  const panes = (cols: number, at: (u: number, v: number) => P3) => Array.from({ length: cols * rows }, (_, i) => {
    const [c, r] = [i % cols, Math.floor(i / cols)]
    const [u, v, uu, vv] = [(c + 0.22) / cols, (r + 0.25) / rows, (c + 0.78) / cols, (r + 0.75) / rows]
    return (i * 7 + seed + r * 3) % 5 < 2 ? <polygon key={i} points={poly([at(u, v), at(uu, v), at(uu, vv), at(u, vv)])} fill={(i + seed) % 3 ? 'var(--lamp)' : 'var(--holo-glass)'} stroke="none" /> : null
  })
  return (
    <g>
      <polygon points={poly([[x, Y, z], [X, Y, z], [X, Y, Z], [x, Y, Z]])} fill="var(--holo-left)" />{panes(cw, (u, v) => [x + w * u, Y, z + h * v])}
      <polygon points={poly([[X, y, z], [X, Y, z], [X, Y, Z], [X, y, Z]])} fill="var(--holo-right)" />{panes(cd, (u, v) => [X, y + d * u, z + h * v])}
      <polygon points={poly([[x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z]])} fill="var(--holo-top)" />
    </g>
  )
}
/** A roof with a ridge along x. */
const Gable = ({ box: [x, y, z, w, d, h] }: { box: Box }) => (
  <g><polygon points={poly([[x, y, z], [x + w, y, z], [x + w, y + d / 2, z + h], [x, y + d / 2, z + h]])} fill="var(--holo-left)" /><polygon points={poly([[x, y + d, z], [x + w, y + d, z], [x + w, y + d / 2, z + h], [x, y + d / 2, z + h]])} fill="var(--holo-top)" /><polygon points={poly([[x + w, y, z], [x + w, y + d, z], [x + w, y + d / 2, z + h]])} fill="var(--holo-right)" /></g>
)
const MODELS: Record<Exclude<PropertyType, 'plot'>, { solid?: Box[]; gable?: Box[] }> = {
  house: { solid: [[-42, -42, 0, 84, 84, 38, 4, 4, 1], [-42, -42, 38, 84, 52, 36, 4, 2, 1], [-34, -36, 74, 24, 24, 10]] },
  villa: { solid: [[-70, -34, 0, 74, 72, 34, 4, 0, 1], [4, -52, 0, 62, 96, 34, 2, 5, 1], [-6, -52, 34, 72, 66, 34, 4, 4, 1], [-70, 50, 0, 62, 26, 2]] },
  floor: { solid: [[-38, -44, 0, 76, 88, 30, 3, 4, 1], [-40, -46, 30, 80, 92, 4], [-38, -44, 34, 76, 88, 30, 3, 4, 1], [-40, -46, 64, 80, 92, 4], [-38, -44, 68, 76, 88, 30, 3, 4, 1], [-40, -46, 98, 80, 92, 4]] },
  apartment: { solid: [[-66, -40, 0, 40, 62, 104, 3, 4, 7], [-22, -34, 0, 52, 60, 158, 4, 4, 10], [-14, -26, 158, 30, 30, 10], [40, -10, 0, 34, 52, 78, 2, 4, 5]] },
  farmhouse: { solid: [[-46, -26, 0, 88, 50, 30, 5, 3, 1]], gable: [[-52, -32, 30, 100, 62, 32]] },
  shop: { solid: [[-70, -34, 0, 140, 62, 42, 9, 3, 1], [-74, 26, 42, 148, 16, 5], [-70, -34, 42, 140, 60, 26, 12, 5, 1]] },
  office: { solid: [[-46, -40, 0, 92, 80, 92, 9, 7, 8], [-32, -28, 92, 64, 56, 46, 6, 5, 4]] },
  warehouse: { solid: [[-80, -48, 0, 150, 96, 42, 0, 0, 0], [-58, 48, 0, 30, 1, 28], [-10, 48, 0, 30, 1, 28]], gable: [[-84, -52, 42, 158, 104, 26]] },
  project: { solid: [[-84, -74, 0, 40, 40, 92, 3, 3, 6], [-20, -78, 0, 44, 44, 150, 3, 3, 10], [44, -70, 0, 36, 44, 108, 3, 3, 7], [-82, 14, 0, 34, 48, 66, 2, 4, 4], [38, 16, 0, 46, 40, 46, 4, 3, 3], [-26, 14, 0, 44, 44, 3]] },
}

type Props = { type: PropertyType; code: string; frontM?: number | null; depthM?: number | null; sqm?: number; roadM?: number | null; labels?: { front: string; depth: string; road?: string | 0 | null } | null; alt?: string; className?: string }

export function Hologram({ type, code, frontM, depthM, sqm = 100, roadM, labels, alt, className }: Props) {
  const seed = [...code].reduce((n, c) => n + c.charCodeAt(0), 0)
  let body
  if (type === 'plot') {
    // The boundary keeps the real proportions. With no measurements it is a square, and carries none.
    const [f, d] = frontM && depthM ? [frontM, depthM] : [Math.sqrt(sqm), Math.sqrt(sqm)]
    // A known road has its real width too, so everything shrinks together when the road is wide.
    const k = Math.min(128 / Math.max(f, d), 175 / (d + (roadM ?? 0)))
    const road = roadM ? Math.max(roadM * k, 14) : 26
    const [w, l] = [(f * k) / 2, (d * k) / 2]
    const corners: P3[] = [[-w, -l, 0], [w, -l, 0], [w, l, 0], [-w, l, 0]]
    const up = (z: number) => corners.map(([x, y]): P3 => [x, y, z])
    body = (
      <g transform={`translate(${(road * 0.433).toFixed(1)} ${(-road * 0.25).toFixed(1)})`}>
        <polygon points={poly([[-420, l + 5, 0], [420, l + 5, 0], [420, l + 5 + road, 0], [-420, l + 5 + road, 0]])} fill="var(--model-road)" stroke="var(--model-line)" /><path d={`M${iso([-420, l + 5 + road / 2, 0])}L${iso([420, l + 5 + road / 2, 0])}`} stroke="var(--model-line)" strokeDasharray="10 9" />
        <polygon points={poly(corners)} fill="var(--holo-left)" stroke="none" />
        {[0.25, 0.5, 0.75].map((v) => <path key={v} d={`M${iso([-w + 2 * w * v, -l, 0])}L${iso([-w + 2 * w * v, l, 0])}M${iso([-w, -l + 2 * l * v, 0])}L${iso([w, -l + 2 * l * v, 0])}`} strokeOpacity={0.3} />)}
        {[[0, 1], [1, 2], [2, 3], [3, 0]].map(([a, b]) => <polygon key={a} points={poly([up(0)[a!]!, up(0)[b!]!, up(22)[b!]!, up(22)[a!]!])} fill="var(--glow)" fillOpacity={0.13} stroke="none" />)}
        <polygon points={poly(up(22))} fill="none" strokeOpacity={0.6} /><polygon points={poly(corners)} fill="none" strokeWidth={3.5} />
        {up(0).map((p, i) => <g key={i}><path d={`M${iso(p)}L${iso(up(34)[i]!)}`} strokeWidth={2} /><circle cx={iso(up(34)[i]!).split(',')[0]} cy={iso(up(34)[i]!).split(',')[1]} r={3.6} fill="var(--lamp)" stroke="none" /></g>)}
        {/* Each measure lies along the line it belongs to. */}
        {labels && frontM && depthM && ([[[0, l - 13, 0], 30, labels.front, 'var(--night)'], [[w + 15, 0, 0], -30, labels.depth, 'var(--night)'], [[0, l + 5 + road / 2, 0], 30, labels.road, 'var(--model-road)']] as const).map(([at, turn, text, edge]) => text && <text key={turn + edge} transform={`translate(${iso([...at])}) rotate(${turn})`} textAnchor="middle" dominantBaseline="central" fontSize={17} fontWeight={700} fill="var(--on-night)" stroke={edge} strokeWidth={5} paintOrder="stroke">{text}</text>)}
      </g>
    )
  } else {
    const m = MODELS[type]
    body = <g transform={seed % 2 ? 'scale(-1 1)' : undefined}>{m.solid?.map((b, i) => <Solid key={i} box={b} seed={seed + i} />)}{m.gable?.map((b, i) => <Gable key={i} box={b} />)}</g>
  }
  const id = `holo-${type}`
  return (
    <svg viewBox={type === 'plot' ? '-200 -140 400 300' : '-200 -190 400 300'} preserveAspectRatio="xMidYMid slice" role={alt ? 'img' : undefined} aria-label={alt} aria-hidden={alt ? undefined : true} className={cn('stage', className)}
      style={{ '--holo-left': 'color-mix(in srgb, var(--glow) 16%, var(--model))', '--holo-right': 'color-mix(in srgb, var(--glow) 7%, var(--model))', '--holo-top': 'color-mix(in srgb, var(--glow) 58%, var(--model))', '--holo-glass': 'color-mix(in srgb, var(--city-mid) 80%, var(--model))' } as React.CSSProperties}>
      <defs><radialGradient id={id}><stop offset="0" stopColor="var(--glow)" stopOpacity={0.42} /><stop offset="1" stopColor="var(--glow)" stopOpacity={0} /></radialGradient></defs>
      <g stroke="var(--model-grid)" strokeWidth={0.8}>{Array.from({ length: 17 }, (_, i) => (i - 8) * 40).map((v) => <path key={v} d={`M${iso([v, -320, 0])}L${iso([v, 320, 0])}M${iso([-320, v, 0])}L${iso([320, v, 0])}`} />)}</g>
      <ellipse cx={0} cy={10} rx={190} ry={105} fill={`url(#${id})`} />
      <g stroke="var(--glow)" strokeWidth={1.1} strokeLinejoin="round">{body}</g>
    </svg>
  )
}
