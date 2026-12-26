import { cn } from '@/lib/utils'

const PEGS = [[9, 12], [38, 7], [43, 36], [5, 40]] as const
const POINTS = PEGS.map((p) => p.join(',')).join(' ')

/** The signature shape: a surveyed boundary with four pegs. Used for selection, the tray and empty states. */
export function PlotOutline({ state = 'empty', label, className }: { state?: 'empty' | 'selected' | 'done'; label?: string; className?: string }) {
  return (
    <span className={cn('relative inline-grid size-12 shrink-0 place-items-center', className)}>
      <svg viewBox="0 0 48 48" className="absolute inset-0 size-full overflow-visible" aria-hidden>
        <polygon
          points={POINTS}
          strokeWidth={state === 'empty' ? 1.5 : 2.5}
          strokeDasharray={state === 'empty' ? '4 3.5' : undefined}
          strokeLinejoin="round"
          className={cn(
            'transition-[fill,stroke] duration-200',
            state === 'empty' && 'fill-transparent stroke-line-strong',
            state === 'selected' && 'fill-accent-soft stroke-accent',
            state === 'done' && 'fill-success-soft stroke-success',
          )}
        />
        {state !== 'empty' && PEGS.map(([x, y]) => (
          <circle key={x} cx={x} cy={y} r={2.8} strokeWidth={2} className={cn('fill-surface', state === 'done' ? 'stroke-success' : 'stroke-accent')} />
        ))}
      </svg>
      {label && <span className="tnum relative text-[0.8125rem] leading-none font-semibold">{label}</span>}
    </span>
  )
}
