'use client'
import { Chip, type Tone } from '@/components/ui/chip'
import type { VisitStatus } from '@/lib/domain/visits'
import { useT } from '@/lib/i18n/client'

const tones: Record<VisitStatus, Tone> = { requested: 'warning', awaiting_buyer: 'warning', confirmed: 'success', started: 'accent', checked_in: 'accent', completed: 'neutral', cancelled: 'danger', no_show: 'danger' }

export function VisitChip({ status }: { status: VisitStatus }) {
  const t = useT()
  return <Chip tone={tones[status]}>{t(`visit.${status}`)}</Chip>
}
