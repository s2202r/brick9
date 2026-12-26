const POINTS = '10,14 62,8 70,60 6,66'

/** How ready a plot is, drawn as its own boundary being walked: each finished step closes more of it. */
export function PlotProgress({ done, total, label }: { done: number; total: number; label: string }) {
  const full = done === total
  return (
    <div role="img" aria-label={label} className="relative grid size-[4.75rem] shrink-0 place-items-center">
      <svg viewBox="0 0 76 74" className="absolute inset-0 size-full" aria-hidden>
        <polygon points={POINTS} className="fill-sunken stroke-line-strong/40" strokeWidth={5} strokeLinejoin="round" />
        {done > 0 && <polygon points={POINTS} pathLength={total} strokeDasharray={`${done} ${total}`} fill="none" strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" className={full ? 'stroke-success' : 'stroke-accent'} />}
      </svg>
      <span aria-hidden className="tnum relative text-lg font-bold">{done}/{total}</span>
    </div>
  )
}
