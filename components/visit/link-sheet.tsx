'use client'
import { MessageCircle, Send } from 'lucide-react'
import { useCallback, useState } from 'react'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { Field } from '@/components/forms/field'
import { Button } from '@/components/ui/button'
import { useT } from '@/lib/i18n/client'
import { issueVisitLink, sendVisitLink } from '@/lib/server/visits'

/** With the broker's WhatsApp number connected the app sends the link itself. Sending it by hand always stays possible. */
export function BuyerLink({ visit, again, automatic }: { visit: string; again: boolean; automatic: boolean }) {
  const t = useT()
  const [ready, setReady] = useState<{ link: string; whatsapp: string } | null>(null)
  const show = useCallback((s: { data?: unknown }) => setReady(s.data as typeof ready), [])
  if (ready) {
    return (
      <div className="space-y-3 card p-4">
        <p role="status" className="font-semibold text-success">{t('visits.linkReady')}</p>
        <p className="text-ink-soft">{t('visits.linkOnce')}</p>
        <Button asChild block size="lg"><a href={ready.whatsapp} target="_blank" rel="noreferrer"><MessageCircle />{t('team.sendWhatsapp')}</a></Button>
        <Field label={t('team.link')} readOnly value={ready.link} onFocus={(e) => e.currentTarget.select()} />
      </div>
    )
  }
  const hidden = <input type="hidden" name="visit" value={visit} />
  return (
    <div className="space-y-3">
      {automatic && <ActionForm action={sendVisitLink}>{hidden}<SubmitButton block size="lg"><Send />{t('messages.sendNow')}</SubmitButton></ActionForm>}
      <ActionForm action={issueVisitLink} onDone={show}>
        {hidden}
        <SubmitButton block size={automatic ? 'md' : 'lg'} variant={again || automatic ? 'secondary' : 'primary'}>{t(automatic ? 'messages.byHand' : again ? 'visits.newLink' : 'visits.makeLink')}</SubmitButton>
      </ActionForm>
    </div>
  )
}
