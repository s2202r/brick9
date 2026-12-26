import type { Facing } from '@/lib/domain/types'
import { feet } from '@/lib/domain/search'
import { cn } from '@/lib/utils'

const TURN: Record<Facing, number> = { north: 0, north_east: 45, east: 90, south_east: 135, south: 180, south_west: 225, west: 270, north_west: 315 }
const W = 220, H = 170, ROAD_TOP = 128
/** One metre is this many units on every card, so a bigger plot is drawn bigger. */
const PER_M = 5.6

/**
 * The plot from above, road at the bottom, all plots at one scale. The needle points north.
 * Without a measured front and depth it draws a square of the same area, dashed because the shape is not known.
 */
export function PlotPlan({ sqm, frontM, depthM, roadM, facing, className, compass = true }: { sqm: number; frontM: number | null; depthM: number | null; roadM: number | null; facing: Facing | null; className?: string; compass?: boolean }) {
  const known = frontM !== null && depthM !== null
  const [front, depth] = known ? [frontM, depthM] : [Math.sqrt(sqm), Math.sqrt(sqm)]
  // Only a plot too big for the card is shrunk.
  const k = Math.min(PER_M, 176 / front, 112 / depth)
  const [w, h] = [front * k, depth * k]
  const [x, y] = [(W - w) / 2, ROAD_TOP - h]
  const road = Math.min(38, Math.max(12, (roadM ?? 5) * 3.4))
  const pegs = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]] as const
  return (
    <span className={cn('relative block overflow-hidden bg-[#dfe6d3]', className)}>
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice" aria-hidden className="absolute inset-0 size-full">
      <g stroke="#b9c5a4" strokeWidth={1.2}>
        {[-3, -2, -1, 0, 1, 2, 3].map((i) => <line key={i} x1={x + i * w} x2={x + i * w} y1={0} y2={ROAD_TOP} />)}
        {[1, 2, 3].map((i) => <line key={i} x1={0} x2={W} y1={ROAD_TOP - i * h} y2={ROAD_TOP - i * h} />)}
      </g>
      <rect x={x + w} y={y} width={w} height={h} fill="#cfd8b6" /><rect x={x - 2 * w} y={y} width={w} height={h} fill="#d6d3ae" /><rect x={x - w} y={y - h} width={w} height={h} fill="#d3dbbf" />
      <rect y={ROAD_TOP} width={W} height={H - ROAD_TOP} fill="#c9c1a4" />
      <rect y={ROAD_TOP + 3} width={W} height={road} fill="#807b70" />
      <line x1={0} x2={W} y1={ROAD_TOP + 3 + road / 2} y2={ROAD_TOP + 3 + road / 2} stroke="#f3efdf" strokeWidth={1.4} strokeDasharray="9 9" opacity={0.8} />
      <rect x={x} y={y} width={w} height={h} fill="#fffdf6" stroke="var(--accent)" strokeWidth={3.5} strokeLinejoin="round" strokeDasharray={known ? undefined : '7 5'} />
      {pegs.map(([px, py]) => <circle key={`${px},${py}`} cx={px} cy={py} r={4} fill="#fffdf6" stroke="var(--accent)" strokeWidth={2.4} />)}
      {known && w > 34 && h > 40 && (
        <g fill="#13201b" fontWeight={650} textAnchor="middle" className="tnum">
          <text x={x + w / 2} y={y + h - 8} fontSize={12}>{feet(front)}′</text>
          <text x={x + 13} y={y + h * 0.36 + 4} fontSize={12}>{feet(depth)}′</text>
        </g>
      )}
    </svg>
    {compass && facing && (
      <svg viewBox="-14 -14 28 28" aria-hidden className="absolute top-2 right-2 size-8">
        <circle r={13} fill="#fffdf6" opacity={0.92} />
        {/* The road side faces down the card, so north is turned to match. */}
        <path transform={`rotate(${180 - TURN[facing]})`} d="M0 -9 L4.2 5 L0 2.4 L-4.2 5Z" fill="var(--accent)" />
      </svg>
    )}
    </span>
  )
}
