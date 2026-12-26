'use client'
import { Mail, Smartphone } from 'lucide-react'
import { useCallback, useState } from 'react'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { Field } from '@/components/forms/field'
import { Button } from '@/components/ui/button'
import { useT } from '@/lib/i18n/client'
import { HumanFields, useProof } from '@/components/public/human'
import { requestCode, requestSignupCode, verifyCode } from '@/lib/server/login'

/** With a ticket, anybody may ask for a code, so the form also shows that a person is using it. */
export function LoginForm({ next, ticket, ways }: { next?: string; ticket?: string; ways: { first: 'phone' | 'email'; both: boolean } }) {
  const t = useT()
  const proof = useProof(ticket ?? '')
  const ask = useCallback(async (...[before, form]: Parameters<typeof requestCode>) => {
    if (!ticket) return requestCode(before, form)
    form.set('proof', await proof())
    return requestSignupCode(before, form)
  }, [ticket, proof])
  const [way, setWay] = useState(ways.first)
  const [to, setTo] = useState<string | null>(null)
  const sent = useCallback((state: { data?: unknown }) => setTo((state.data as { to: string }).to), [])
  const email = way === 'email'

  if (!to) {
    return (
      <>
        <ActionForm key={way} action={ask} onDone={sent} className="space-y-4">
          {ticket && <HumanFields ticket={ticket} />}
          {email
            ? <Field label={t('login.email')} name="email" type="email" inputMode="email" autoComplete="email" required maxLength={254} autoFocus={!ticket} placeholder="aap@example.com" />
            : <Field label={t('login.phone')} name="phone" type="tel" inputMode="tel" autoComplete="tel" required autoFocus={!ticket} placeholder={t('login.phonePlaceholder')} />}
          <SubmitButton block size="lg">{t('login.getCode')}</SubmitButton>
        </ActionForm>
        {ways.both && <Button variant="quiet" className="mt-2 w-full" onClick={() => setWay(email ? 'phone' : 'email')}>{email ? <Smartphone /> : <Mail />}{t(email ? 'login.usePhone' : 'login.useEmail')}</Button>}
      </>
    )
  }
  return (
    <div>
      <p className="mb-4 text-ink-soft" role="status">{t(email ? 'login.sentToEmail' : 'login.sentTo', { phone: to, email: to })}</p>
      <ActionForm action={verifyCode} className="space-y-4">
        <input type="hidden" name={way} value={to} />
        <input type="hidden" name="next" value={next ?? ''} />
        <Field label={t('login.code')} name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required autoFocus />
        <SubmitButton block size="lg">{t('login.enter')}</SubmitButton>
      </ActionForm>
      <Button variant="quiet" className="mt-2 -ml-3" onClick={() => setTo(null)}>{t(email ? 'login.changeEmail' : 'login.changePhone')}</Button>
    </div>
  )
}
