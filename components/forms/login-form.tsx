'use client'
import { useCallback, useState } from 'react'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { Field } from '@/components/forms/field'
import { Button } from '@/components/ui/button'
import { useT } from '@/lib/i18n/client'
import { HumanFields, useProof } from '@/components/public/human'
import { requestCode, requestSignupCode, verifyCode } from '@/lib/server/login'

/** With a ticket, anybody may ask for a code, so the form also shows that a person is using it. */
export function LoginForm({ next, ticket }: { next?: string; ticket?: string }) {
  const t = useT()
  const proof = useProof(ticket ?? '')
  const ask = useCallback(async (...[before, form]: Parameters<typeof requestCode>) => {
    if (!ticket) return requestCode(before, form)
    form.set('proof', await proof())
    return requestSignupCode(before, form)
  }, [ticket, proof])
  const [phone, setPhone] = useState<string | null>(null)
  const sent = useCallback((state: { data?: unknown }) => setPhone((state.data as { phone: string }).phone), [])

  if (!phone) {
    return (
      <ActionForm action={ask} onDone={sent} className="space-y-4">
        {ticket && <HumanFields ticket={ticket} />}
        <Field label={t('login.phone')} name="phone" type="tel" inputMode="tel" autoComplete="tel" required autoFocus={!ticket} placeholder={t('login.phonePlaceholder')} />
        <SubmitButton block size="lg">{t('login.getCode')}</SubmitButton>
      </ActionForm>
    )
  }
  return (
    <div>
      <p className="mb-4 text-ink-soft" role="status">{t('login.sentTo', { phone })}</p>
      <ActionForm action={verifyCode} className="space-y-4">
        <input type="hidden" name="phone" value={phone} />
        <input type="hidden" name="next" value={next ?? ''} />
        <Field label={t('login.code')} name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required autoFocus />
        <SubmitButton block size="lg">{t('login.enter')}</SubmitButton>
      </ActionForm>
      <Button variant="quiet" className="mt-2 -ml-3" onClick={() => setPhone(null)}>{t('login.changePhone')}</Button>
    </div>
  )
}
