'use client'
import { MessageCircle } from 'lucide-react'
import { useCallback, useState } from 'react'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { Field } from '@/components/forms/field'
import { Button } from '@/components/ui/button'
import { useT } from '@/lib/i18n/client'
import { issueCareLink } from '@/lib/server/care'

/** The link to the land owner's page, shown once. */
export function CareLink({ client }: { client: string }) {
  const t = useT()
  const [ready, setReady] = useState<{ link: string; whatsapp: string } | null>(null)
  const show = useCallback((s: { data?: unknown }) => setReady(s.data as typeof ready), [])
  if (!ready) return <ActionForm action={issueCareLink} onDone={show}><input type="hidden" name="client" value={client} /><SubmitButton block>{t('care.makeLink')}</SubmitButton></ActionForm>
  return (
    <div className="space-y-3">
      <p role="status" className="font-semibold text-success">{t('care.linkReady')}</p>
      <Button asChild block size="lg"><a href={ready.whatsapp} target="_blank" rel="noreferrer"><MessageCircle />{t('team.sendWhatsapp')}</a></Button>
      <Field label={t('team.link')} readOnly value={ready.link} onFocus={(e) => e.currentTarget.select()} />
    </div>
  )
}
