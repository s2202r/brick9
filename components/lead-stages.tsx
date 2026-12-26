import type { Stage } from '@/lib/domain/leads'
import { cn } from '@/lib/utils'

const PATH: Stage[] = ['new', 'contacted', 'visit_planned', 'visited', 'negotiating', 'won']

/** How far a lead has come, from new to deal. */
export function LeadStages({ stage, label }: { stage: Stage; label: string }) {
  const at = PATH.indexOf(stage)
  if (at < 0) return null
  return (
    <div className="mb-5" role="img" aria-label={`${label} (${at + 1}/${PATH.length})`}>
      <div className="flex gap-1.5" aria-hidden>
        {PATH.map((s, i) => <span key={s} className={cn('h-2 flex-1 rounded-full transition-colors duration-300', i <= at ? (stage === 'won' ? 'bg-success' : 'bg-accent') : 'bg-sunken')} />)}
      </div>
    </div>
  )
}
