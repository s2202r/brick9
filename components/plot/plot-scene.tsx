import type { Scenery } from '@/lib/domain/types'

type Props = {
  frontM: number
  depthM: number
  roadM: number | null
  scenery: Scenery
  labels: { front: string; depth: string; road: string | null; alt: string }
  animate?: boolean
  className?: string
  /** Which edge stays when the picture is cropped. The home page is wide and keeps its sky. */
  keep?: 'middle' | 'top'
}

const W = 800
const HORIZON = 150
const CAMERA = { distance: 10, height: 9.1, focal: 396 }

/**
 * The plot drawn in perspective from its real proportions: boundary, corner pegs, road and neighbours.
 * It stands in for a photo and never shows where the plot is.
 */
export function PlotScene({ frontM, depthM, roadM, scenery, labels, animate = false, className, keep = 'middle' }: Props) {
  // Scale so the longer side is about 10 units; very long plots are capped to stay in frame.
  const k = 10 / Math.max(frontM, Math.min(depthM, frontM * 2.2))
  const w = frontM * k
  const depth = Math.min(depthM, frontM * 2.2) * k
  const road = (roadM ?? 4) * k

  const at = (x: number, z: number): [number, number] => {
    const d = Math.max(0.5, z + CAMERA.distance)
    return [W / 2 + (CAMERA.focal * x) / d, HORIZON + (CAMERA.focal * CAMERA.height) / d]
  }
  const poly = (...pts: [number, number][]) => pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')

  const verge = 0.5
  const [a, b, c, d] = [at(-w / 2, 0), at(w / 2, 0), at(w / 2, depth), at(-w / 2, depth)]
  const rows = [0, depth, depth * 2, depth * 3.2, depth * 5]
  const cols = Array.from({ length: 15 }, (_, i) => (i - 7) * w + w / 2)
  const farZ = 160
  const roadTop = at(0, -verge)[1]
  const roadBottom = at(0, Math.max(-verge - road, -11))[1]
  const roadMid = Math.min(566, (roadTop + Math.min(roadBottom, 600)) / 2)
  const sideMid: [number, number] = [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2]

  return (
    <svg viewBox={`0 0 ${W} 600`} preserveAspectRatio={keep === 'top' ? 'xMidYMin slice' : 'xMidYMid slice'} {...(labels.alt ? { role: 'img', 'aria-label': labels.alt } : { 'aria-hidden': true })} className={className}>
      <defs>
        <linearGradient id="ps-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#b9d0d8" />
          <stop offset="1" stopColor="#eee9da" />
        </linearGradient>
        <linearGradient id="ps-land" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a9b384" />
          <stop offset="1" stopColor="#7c8f55" />
        </linearGradient>
        <linearGradient id="ps-fade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.27" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.55" stopColor="#fff" />
        </linearGradient>
        <linearGradient id="ps-road" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8b867b" />
          <stop offset="1" stopColor="#6d6960" />
        </linearGradient>
        <mask id="ps-lines"><rect width={W} height="600" fill="url(#ps-fade)" /></mask>
      </defs>
      <rect width={W} height={HORIZON + 4} fill="url(#ps-sky)" />
      <Backdrop scenery={scenery} />
      <rect y={HORIZON} width={W} height={600 - HORIZON} fill="url(#ps-land)" />

      {/* Neighbouring ground, some of it ploughed, so the plot sits among others. */}
      {[[-1, 0, '#94a066'], [1, 1, '#b8a875'], [-2, 1, '#a89a68'], [2, 0, '#8a9a5c'], [0, 2, '#9aa86c'], [-1, 2, '#c0b07e'], [3, 2, '#92a063'], [-4, 0, '#b3a472']].map(([col, row, fill]) => {
        const x0 = (col as number) * w - w / 2
        const [z0, z1] = [rows[row as number]!, rows[(row as number) + 1]!]
        return <polygon key={`${col}-${row}`} fill={fill as string} opacity={0.75} points={poly(at(x0, z0), at(x0 + w, z0), at(x0 + w, z1), at(x0, z1))} />
      })}
      <g stroke="#f3efdf" strokeWidth={1.5} opacity={0.6} mask="url(#ps-lines)">
        {rows.map((z) => <line key={z} x1={0} x2={W} y1={at(0, z)[1]} y2={at(0, z)[1]} />)}
        {cols.map((x) => {
          const [p, q] = [at(x, 0), at(x, farZ)]
          return <line key={x} x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} />
        })}
      </g>

      {/* Trees along the far field lines give the ground a sense of size. */}
      {[[-3.1, 3], [-2.2, 3], [1.9, 3], [2.9, 3], [-2.1, 2], [2.6, 2], [3.4, 2], [-1.75, 1], [1.8, 1]].map(([col, row]) => {
        const [x, y] = at(col! * w, rows[row!]!)
        const r = (CAMERA.focal * 0.75) / (rows[row!]! + CAMERA.distance)
        return (
          <g key={`${col}-${row}`}>
            <ellipse cx={x + r * 0.5} cy={y + 1} rx={r * 1.25} ry={r * 0.28} fill="#59683a" opacity={0.45} />
            <rect x={x - r * 0.09} y={y - r} width={r * 0.18} height={r} fill="#6d5a3f" />
            <circle cx={x} cy={y - r * 1.7} r={r} fill="#5a7340" />
            <circle cx={x - r * 0.28} cy={y - r * 1.95} r={r * 0.62} fill="#6f8a4d" />
          </g>
        )
      })}

      {/* Road */}
      <rect y={at(0, 0)[1]} width={W} height={600 - at(0, 0)[1]} fill="#a99a74" />
      <rect y={roadTop} width={W} height={Math.max(0, roadBottom - roadTop)} fill="url(#ps-road)" />
      <rect y={roadTop} width={W} height={3} fill="#e5dfcf" opacity={0.7} />

      {/* The plot itself */}
      <polygon points={poly(a, b, c, d)} fill="#d9c79a" />
      <polygon points={poly(a, b, c, d)} fill="none" stroke="#fffdf6" strokeWidth={9} strokeLinejoin="round" pathLength={1} className={animate ? 'boundary-draw' : undefined} />
      <polygon points={poly(a, b, c, d)} fill="none" stroke="var(--accent)" strokeWidth={5} strokeLinejoin="round" pathLength={1} className={animate ? 'boundary-draw' : undefined} />
      <g className={animate ? 'after-boundary' : undefined}>
        {[c, d, a, b].map(([x, y], i) => {
          const h = i < 2 ? 15 : 27
          const t = i < 2 ? 5 : 9
          return (
            <g key={i}>
              <rect x={x - t / 2} y={y - h} width={t} height={h + 2} fill="#fffdf6" />
              <rect x={x - t / 2} y={y - h} width={t} height={h * 0.35} fill="var(--accent)" />
            </g>
          )
        })}
        <Label x={W / 2} y={a[1] - 26} text={labels.front} />
        <Label x={sideMid[0] + 62} y={sideMid[1] - 6} text={labels.depth} />
        {labels.road && (
          <text x={W / 2} y={roadMid + 8} textAnchor="middle" fill="#fffdf6" fontSize={25} fontWeight={600}>{labels.road}</text>
        )}
      </g>
    </svg>
  )
}

function Label({ x, y, text }: { x: number; y: number; text: string }) {
  if (!text) return null
  const width = text.length * 12.5 + 24
  return (
    <g>
      <rect x={x - width / 2} y={y - 19} width={width} height={36} rx={4} fill="#fffdf6" />
      <text x={x} y={y + 8} textAnchor="middle" fill="#1d1c1a" fontSize={25} fontWeight={650} className="tnum">{text}</text>
    </g>
  )
}

function Backdrop({ scenery }: { scenery: Scenery }) {
  if (scenery === 'hills') {
    return (
      <g>
        <path d="M0 96 L70 62 L128 84 L214 30 L286 74 L352 48 L440 88 L520 40 L604 82 L676 56 L800 100 V160 H0Z" fill="#a3b5b4" />
        <path d="M0 122 L90 88 L176 116 L262 82 L360 120 L470 92 L560 124 L660 90 L740 112 L800 98 V160 H0Z" fill="#7f9787" />
        <path d="M0 142 Q90 116 190 136 T400 134 T610 138 T800 128 V160 H0Z" fill="#66804f" />
      </g>
    )
  }
  if (scenery === 'city') {
    const blocks = [[20, 34], [64, 58], [96, 40], [150, 72], [186, 46], [240, 30], [300, 64], [336, 88], [372, 52], [430, 38], [486, 70], [524, 44], [580, 60], [616, 92], [654, 50], [706, 36], [752, 62]]
    return (
      <g>
        <g fill="#a9b1ae">{blocks.map(([x, h]) => <rect key={x} x={x} y={150 - h!} width={34} height={h} />)}</g>
        <path d="M0 146 Q60 132 120 144 T260 142 T420 145 T600 141 T800 144 V160 H0Z" fill="#71875a" />
      </g>
    )
  }
  return (
    <g>
      <path d="M0 138 Q200 126 400 135 T800 130 V160 H0Z" fill="#a8b594" />
      <g fill="#6d8453">
        {[30, 58, 120, 250, 276, 300, 415, 540, 566, 640, 720, 748].map((x, i) => <ellipse key={x} cx={x} cy={143 - (i % 3) * 3} rx={17 + (i % 3) * 5} ry={9 + (i % 3) * 4} />)}
      </g>
    </g>
  )
}
