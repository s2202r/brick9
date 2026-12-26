'use client'
import { useCallback, useState } from 'react'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { Field, TextField } from '@/components/forms/field'
import { HumanFields, useProof } from '@/components/public/human'
import { REPORT_KINDS } from '@/lib/domain/report-kinds'
import { useT } from '@/lib/i18n/client'
import { reportAbuse } from '@/lib/server/abuse'

export function ReportForm({ ticket, plot }: { ticket: string; plot: string }) {
  const t = useT()
  const [sent, setSent] = useState(false)
  const proof = useProof(ticket)
  const send = useCallback(async (...[before, form]: Parameters<typeof reportAbuse>) => {
    form.set('proof', await proof())
    return reportAbuse(before, form)
  }, [proof])
  if (sent) return <div role="status" className="card p-5"><p className="text-xl font-bold text-success">{t('report.sent')}</p><p className="mt-1">{t('report.sentHelp')}</p></div>
  return (
    <div onFocus={() => void proof()}>
      <ActionForm action={send} onDone={() => setSent(true)} className="space-y-5">
        <HumanFields ticket={ticket} />
        <input type="hidden" name="plot" value={plot} />
        <fieldset>
          <legend className="mb-2 font-medium">{t('report.what')}</legend>
          <div className="space-y-2">
            {REPORT_KINDS.map((k, i) => (
              <label key={k} className="flex min-h-14 cursor-pointer items-center gap-3 rounded-md border-2 border-line bg-surface px-4 py-2 leading-snug font-semibold has-checked:border-accent has-checked:bg-accent-soft">
                <input type="radio" name="kind" value={k} defaultChecked={i === 0} className="size-5 shrink-0 accent-accent" />{t(`report.kind.${k}`)}
              </label>
            ))}
          </div>
        </fieldset>
        <TextField label={t('report.message')} name="message" required minLength={3} maxLength={1000} rows={4} />
        <Field label={t('report.contact')} name="contact" maxLength={120} autoComplete="tel" hint={t('report.contactHelp')} />
        <SubmitButton block size="lg">{t('report.send')}</SubmitButton>
      </ActionForm>
    </div>
  )
}
