import type { PropertyType } from '@/lib/domain/types'
import { cn } from '@/lib/utils'
import { Model, type ModelName } from './model'

type Props = { type: PropertyType; code: string; frontM?: number | null; depthM?: number | null; sqm?: number; roadM?: number | null; /** Written along the edges of a plot. */ labels?: { front: string; depth: string; road?: string | 0 | null } | null; alt?: string; className?: string }

/** Where the fence of each model stands in its picture (1200 by 900): the corners back left, back right, front right, front left. Printed by scripts/pictures/render.mjs. */
const PLOTS = {
  'plot-wide': [[498, 297], [875, 433], [664, 587], [272, 421]], 'plot-square': [[565, 289], [868, 395], [623, 570], [305, 435]], 'plot-deep': [[631, 289], [845, 362], [573, 549], [347, 453]],
} as const satisfies Partial<Record<ModelName, unknown>>

/** What is for sale, as a small model. Land comes in three shapes, the nearest to its own, with its measures along the edges. */
export function Hologram({ type, frontM, depthM, sqm = 100, labels, alt, className }: Props) {
  const ratio = (depthM ?? Math.sqrt(sqm * 1.4)) / (frontM ?? Math.sqrt(sqm / 1.4))
  const land = ratio < 0.9 ? 'plot-wide' : ratio < 1.32 ? 'plot-square' : 'plot-deep'
  const [, br, fr, fl] = PLOTS[land]
  const line = (a: readonly number[], b: readonly number[], dx: number, dy: number) => ({ a: [a[0]! + dx, a[1]! + dy], b: [b[0]! + dx, b[1]! + dy] })
  return (
    <span role={alt ? 'img' : undefined} aria-label={alt} aria-hidden={alt ? undefined : true} className={cn('stage block overflow-hidden', !/\b(absolute|relative)\b/.test(className ?? '') && 'relative', className)}>
      <Model name={type === 'plot' ? land : type === 'floor' ? 'house' : type} className="absolute inset-0 size-full p-[2%]" />
      {type === 'plot' && labels && (
        <svg viewBox="0 0 1200 900" className="absolute inset-0 size-full p-[2%]" fill="none">
          {([[line(fl, fr, -30, 66), labels.front], [line(br, fr, 52, 50), labels.depth]] as const).map(([{ a, b }, text]) => (
            <g key={a.join()} stroke="var(--on-night)" strokeWidth={5} strokeLinecap="round">
              <path d={`M${a[0]} ${a[1]}L${b[0]} ${b[1]}`} strokeDasharray="2 13" />
              {[a, b].map((p) => <circle key={p.join()} cx={p[0]} cy={p[1]} r={9} fill="var(--accent)" stroke="var(--surface)" strokeWidth={4} />)}
              <Tag x={(a[0]! + b[0]!) / 2} y={(a[1]! + b[1]!) / 2} text={text} />
            </g>
          ))}
          {labels.road && <Tag x={Math.max(190, 232 - labels.road.length * 3)} y={478} text={labels.road} road />}
        </svg>
      )}
    </span>
  )
}

const Tag = ({ x, y, text, road }: { x: number; y: number; text: string; road?: boolean }) => {
  const w = Math.max(100, 44 + text.length * 27)
  return (
    <g stroke="none"><rect x={x - w / 2} y={y - 36} width={w} height={72} rx={36} fill={road ? 'var(--ink)' : 'var(--surface)'} stroke={road ? 'none' : 'var(--accent)'} strokeWidth={4} />
      <text x={x} y={y + 17} textAnchor="middle" fontSize={48} fontWeight={700} fill={road ? 'var(--ground)' : 'var(--ink)'}>{text}</text></g>
  )
}
