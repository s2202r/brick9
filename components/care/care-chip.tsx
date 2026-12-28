import { Chip, type Tone } from '@/components/ui/chip'
import type { CareAnswer, CareStep, PlanStep } from '@/lib/domain/care'
import type { Translate } from '@/lib/i18n'

const STEP: Record<CareStep, Tone> = { requested: 'warning', quoted: 'neutral', accepted: 'warning', assigned: 'accent', started: 'accent', submitted: 'warning', sent: 'success', cancelled: 'neutral' }
const PLAN: Record<PlanStep, Tone> = { requested: 'warning', offered: 'neutral', active: 'success', paused: 'warning', ended: 'neutral' }
export const answerTone: Record<CareAnswer, Tone> = { ok: 'success', problem: 'danger', unknown: 'warning' }

export const CareChip = ({ step, t }: { step: string; t: Translate }) => <Chip tone={STEP[step as CareStep]}>{t(`care.step.${step as CareStep}`)}</Chip>
export const PlanChip = ({ step, t }: { step: string; t: Translate }) => <Chip tone={PLAN[step as PlanStep]}>{t(`care.plan.${step as PlanStep}`)}</Chip>
