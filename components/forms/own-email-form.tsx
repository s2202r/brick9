'use client'
import { useCallback, useState } from 'react'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { Field } from '@/components/forms/field'
import { Button } from '@/components/ui/button'
import { useT } from '@/lib/i18n/client'
import { askOwnEmail, saveOwnEmail } from '@/lib/server/own-email'

/** An email address for one's own login: first the address, then the code that arrives there. */
export function OwnEmailForm({ has }: { has: boolean }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const [to, setTo] = useState<string | null>(null)
  const sent = useCallback((state: { data?: unknown }) => setTo((state.data as { to: string }).to), [])
  const saved = useCallback(() => { setTo(null); setOpen(false) }, [])
  if (!open) return <Button variant="secondary" onClick={() => setOpen(true)}>{t(has ? 'login.changeEmail' : 'ownEmail.add')}</Button>
  if (!to) {
    return (
      <ActionForm key="ask" action={askOwnEmail} onDone={sent} className="max-w-md space-y-4">
        <Field label={t('login.email')} name="email" type="email" inputMode="email" autoComplete="email" required maxLength={254} autoFocus placeholder="aap@example.com" />
        <div className="flex flex-wrap gap-2"><SubmitButton>{t('login.getCode')}</SubmitButton><Button variant="quiet" onClick={() => setOpen(false)}>{t('common.close')}</Button></div>
      </ActionForm>
    )
  }
  return (
    <div className="max-w-md">
      <p role="status" className="mb-4 text-ink-soft">{t('ownEmail.sentTo', { email: to })}</p>
      <ActionForm key="code" action={saveOwnEmail} onDone={saved} className="space-y-4">
        <Field label={t('login.code')} name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required autoFocus />
        <SubmitButton>{t('common.save')}</SubmitButton>
      </ActionForm>
      <Button variant="quiet" className="mt-2 -ml-3" onClick={() => setTo(null)}>{t('login.changeEmail')}</Button>
    </div>
  )
}
