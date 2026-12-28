'use client'
import { MessageCircle } from 'lucide-react'
import { useCallback, useState } from 'react'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { Field } from '@/components/forms/field'
import { Button } from '@/components/ui/button'
import { useT } from '@/lib/i18n/client'
import { issueReviewLink, sendQuote } from '@/lib/server/quotes'

/** Makes a customer's link and shows it once: to their quotation, or to the page where they write a review. */
export function LinkForm({ id, kind, label, confirm, quiet }: { id: string; kind: 'quote' | 'review'; label: string; confirm?: string; quiet?: boolean }) {
  const t = useT()
  const [ready, setReady] = useState<{ link: string; whatsapp: string } | null>(null)
  const show = useCallback((s: { data?: unknown }) => setReady(s.data as typeof ready), [])
  if (!ready) return <ActionForm action={kind === 'quote' ? sendQuote : issueReviewLink} onDone={show} confirm={confirm}><input type="hidden" name="id" value={id} /><SubmitButton block size={quiet ? 'md' : 'lg'} variant={quiet ? 'secondary' : 'primary'}>{label}</SubmitButton></ActionForm>
  return (
    <div className="space-y-3">
      <p role="status" className="font-semibold text-success">{t('quotes.linkReady')}</p>
      <Button asChild block size="lg"><a href={ready.whatsapp} target="_blank" rel="noreferrer"><MessageCircle />{t('team.sendWhatsapp')}</a></Button>
      <Field label={t('team.link')} readOnly value={ready.link} onFocus={(e) => e.currentTarget.select()} />
    </div>
  )
}
