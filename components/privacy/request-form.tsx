'use client'
import { useCallback, useState } from 'react'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { Field, TextField } from '@/components/forms/field'
import { HumanFields, useProof } from '@/components/public/human'
import { useT } from '@/lib/i18n/client'
import { askPrivacy } from '@/lib/server/privacy-public'

const KINDS = ['copy', 'correct', 'stop', 'erase'] as const

export function PrivacyForm({ ticket }: { ticket: string }) {
  const t = useT()
  const [sent, setSent] = useState(false)
  const proof = useProof(ticket)
  const send = useCallback(async (...[before, form]: Parameters<typeof askPrivacy>) => {
    form.set('proof', await proof())
    return askPrivacy(before, form)
  }, [proof])
  if (sent) return <div role="status" className="card p-5"><p className="text-xl font-bold text-success">{t('ask.sent')}</p><p className="mt-1">{t('ask.sentHelp')}</p></div>
  return (
    <div onFocus={() => void proof()}>
      <ActionForm action={send} onDone={() => setSent(true)} className="space-y-5">
        <HumanFields ticket={ticket} />
        <fieldset>
          <legend className="mb-2 font-medium">{t('ask.what')}</legend>
          <div className="space-y-2">
            {KINDS.map((k, i) => (
              <label key={k} className="flex min-h-14 cursor-pointer items-center gap-3 rounded-md border-2 border-line bg-surface px-4 py-2 leading-snug has-checked:border-accent has-checked:bg-accent-soft">
                <input type="radio" name="kind" value={k} defaultChecked={i === 0} className="size-5 shrink-0 accent-accent" /><span><b className="block font-semibold">{t(`ask.kind.${k}`)}</b><span className="text-ink-soft">{t(`ask.help.${k}`)}</span></span>
              </label>
            ))}
          </div>
        </fieldset>
        <Field label={t('book.phone')} name="phone" type="tel" inputMode="tel" required autoComplete="tel" hint={t('ask.phoneHelp')} />
        <Field label={t('book.name')} name="name" maxLength={80} autoComplete="name" required />
        <TextField label={t('ask.more')} name="message" maxLength={500} rows={3} />
        <SubmitButton block size="lg">{t('ask.send')}</SubmitButton>
      </ActionForm>
    </div>
  )
}
