import { Check, CheckCheck, CircleAlert, Clock } from 'lucide-react'
import type { Tone } from '@/components/ui/chip'
import type { MessageKey, Translate } from '@/lib/i18n'
import { cn } from '@/lib/utils'

const looks: Record<string, [typeof Check, string, Tone]> = {
  queued: [Clock, 'text-ink-soft', 'neutral'], sending: [Clock, 'text-ink-soft', 'neutral'], sent: [Check, 'text-ink-soft', 'neutral'],
  delivered: [CheckCheck, 'text-success', 'success'], read: [CheckCheck, 'text-success', 'success'],
  failed: [CircleAlert, 'text-danger', 'danger'], unsure: [CircleAlert, 'text-warning', 'warning'], cancelled: [Clock, 'text-ink-soft', 'neutral'],
}
export const messageTone = (status: string): Tone => looks[status]?.[2] ?? 'neutral'

/** What became of the last WhatsApp message to this buyer. */
export function MessageLine({ kind, status, time, t }: { kind: string; status: string; time: string; t: Translate }) {
  const [Icon, color] = looks[status] ?? looks.queued!
  return <p className="flex items-start gap-2"><Icon className={cn('mt-0.5 size-5 shrink-0', color)} aria-hidden /><span><b className="font-semibold">{t(`message.${kind}` as MessageKey)}:</b> {t(`message.is.${status}` as MessageKey)} · <span className="tnum">{time}</span></span></p>
}
