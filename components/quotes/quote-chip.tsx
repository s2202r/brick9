import { Chip } from '@/components/ui/chip'
import type { QuoteStep } from '@/lib/domain/quotes'
import type { Translate } from '@/lib/i18n'

export const QuoteChip = ({ status, expired, t }: { status: QuoteStep; expired: boolean; t: Translate }) => (
  <Chip tone={expired || status === 'declined' ? 'danger' : status === 'accepted' || status === 'done' ? 'success' : status === 'sent' ? 'accent' : 'neutral'}>{t(expired ? 'quotes.expired' : `quotes.step.${status}`)}</Chip>
)
