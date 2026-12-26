'use client'
import { MessageCircle } from 'lucide-react'
import { useCallback, useState } from 'react'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { Field } from '@/components/forms/field'
import { Button } from '@/components/ui/button'
import { useT } from '@/lib/i18n/client'
import { issueVisitLink } from '@/lib/server/visits'

export function BuyerLink({ visit, again }: { visit: string; again: boolean }) {
  const t = useT()
  const [ready, setReady] = useState<{ link: string; whatsapp: string } | null>(null)
  const show = useCallback((s: { data?: unknown }) => setReady(s.data as typeof ready), [])
  if (ready) {
    return (
      <div className="space-y-3 rounded-lg border border-line-strong bg-surface p-4">
        <p role="status" className="font-semibold text-success">{t('visits.linkReady')}</p>
        <p className="text-ink-soft">{t('visits.linkOnce')}</p>
        <Button asChild block size="lg"><a href={ready.whatsapp} target="_blank" rel="noreferrer"><MessageCircle />{t('team.sendWhatsapp')}</a></Button>
        <Field label={t('team.link')} readOnly value={ready.link} onFocus={(e) => e.currentTarget.select()} />
      </div>
    )
  }
  return (
    <ActionForm action={issueVisitLink} onDone={show}>
      <input type="hidden" name="visit" value={visit} />
      <SubmitButton block size="lg" variant={again ? 'secondary' : 'primary'}>{t(again ? 'visits.newLink' : 'visits.makeLink')}</SubmitButton>
    </ActionForm>
  )
}
