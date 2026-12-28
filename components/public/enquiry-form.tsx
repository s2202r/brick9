'use client'
import { useCallback, useState } from 'react'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { CheckField, Field, SelectField, TextField } from '@/components/forms/field'
import { HumanFields, useProof } from '@/components/public/human'
import type { EnquiryKind } from '@/lib/domain/pages'
import { useT } from '@/lib/i18n/client'
import { sendEnquiry } from '@/lib/server/enquiry-public'

type Option = { value: string; label: string }
type Props = { kind: EnquiryKind; ticket: string; tenant: string; types?: Option[]; cities?: { name: string; areas: Option[] }[]; job?: string; /** Services to choose from. */ offers?: Option[] }

/** One short form for a need, a property to sell, a job, or a service. */
export function EnquiryForm({ kind, ticket, tenant, types, cities, job, offers }: Props) {
  const t = useT()
  const [sent, setSent] = useState(false)
  const proof = useProof(ticket)
  const send = useCallback(async (...[before, form]: Parameters<typeof sendEnquiry>) => {
    form.set('proof', await proof())
    return sendEnquiry(before, form)
  }, [proof])
  if (sent) return <div role="status" className="card lit rounded-xl p-6"><p className="wide text-2xl font-bold text-success">{t('enq.sent')}</p><p className="mt-2 text-lg">{t('enq.sentHelp', { tenant })}</p></div>
  const pick = <option value="">{t('enq.any')}</option>
  return (
    <div onFocus={() => void proof()}>
      <ActionForm action={send} onDone={() => setSent(true)} className="space-y-5">
        <HumanFields ticket={ticket} />
        <input type="hidden" name="kind" value={kind} /><input type="hidden" name="lang" value={t.lang} />
        {job && <input type="hidden" name="job" value={job} />}
        {offers && <SelectField label={t('enq.service')} name="job" required defaultValue=""><option value="" disabled>{t('common.choose')}</option>{offers.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</SelectField>}
        {types && <SelectField label={t('enq.type')} name="type" defaultValue="">{pick}{types.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</SelectField>}
        {cities && cities.length > 0 && <SelectField label={t('enq.area')} name="area" defaultValue="">{pick}{cities.map((c) => <optgroup key={c.name} label={c.name}>{c.areas.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</optgroup>)}</SelectField>}
        {(kind === 'property' || kind === 'requirement') && <Field label={t(kind === 'property' ? 'enq.price' : 'enq.budget')} name="lakh" type="number" inputMode="decimal" min={0.1} max={100000} step="any" hint={t('enq.lakhHelp')} />}
        <Field label={t('book.name')} name="name" required minLength={2} maxLength={80} autoComplete="name" />
        <Field label={t('book.phone')} name="phone" type="tel" inputMode="tel" required autoComplete="tel" />
        <TextField label={t(`enq.more.${kind}`)} name="message" maxLength={1000} rows={4} hint={kind === 'property' ? t('enq.noPapers') : undefined} />
        <CheckField name="agree" required label={t('enq.consent', { tenant })} />
        <SubmitButton block size="lg">{t(`enq.send.${kind}`)}</SubmitButton>
      </ActionForm>
    </div>
  )
}
