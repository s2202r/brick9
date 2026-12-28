'use client'
import { useCallback, useState } from 'react'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { CheckField, Field, SelectField, TextField } from '@/components/forms/field'
import { HumanFields, useProof } from '@/components/public/human'
import { TypePicture } from '@/components/public/type-picture'
import { useT } from '@/lib/i18n/client'
import { requestCare } from '@/lib/server/care-public-actions'

type Option = { value: string; label: string }

/** Asks the dealer to look at the visitor's own land. */
export function CareForm({ ticket, tenant, services, types, cities }: { ticket: string; tenant: string; services: Option[]; types: Option[]; cities: { name: string; areas: Option[] }[] }) {
  const t = useT()
  const [type, setType] = useState('')
  const [sent, setSent] = useState(false)
  const proof = useProof(ticket)
  const send = useCallback(async (...[before, form]: Parameters<typeof requestCare>) => {
    form.set('proof', await proof())
    return requestCare(before, form)
  }, [proof])
  if (sent) return <div role="status"><p className="wide text-2xl font-bold text-success">{t('enq.sent')}</p><p className="mt-2 text-lg">{t('enq.careSent', { tenant })}</p></div>
  return (
    <div onFocus={() => void proof()}>
      <TypePicture type={type || 'house'} className="-mx-5 -mt-5 mb-6 h-56 sm:-mx-8 sm:-mt-8 lg:h-72" />
      <h2 className="mb-5 text-2xl font-bold">{t('enq.careTitle')}</h2>
      <ActionForm action={send} onDone={() => setSent(true)} className="space-y-5">
        <HumanFields ticket={ticket} /><input type="hidden" name="lang" value={t.lang} />
        <SelectField label={t('enq.service')} name="service" required>{services.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</SelectField>
        <SelectField label={t('enq.type')} name="type" required value={type} onChange={(e) => setType(e.target.value)}><option value="" disabled>{t('common.choose')}</option>{types.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</SelectField>
        <Field label={t('enq.land')} name="label" required minLength={2} maxLength={160} hint={t('enq.landHelp')} />
        {cities.length > 0 && <SelectField label={t('enq.area')} name="area" defaultValue=""><option value="">{t('enq.any')}</option>{cities.map((c) => <optgroup key={c.name} label={c.name}>{c.areas.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</optgroup>)}</SelectField>}
        <Field label={t('book.name')} name="name" required minLength={2} maxLength={80} autoComplete="name" />
        <Field label={t('book.phone')} name="phone" type="tel" inputMode="tel" required autoComplete="tel" />
        <TextField label={t('enq.careMore')} name="message" maxLength={1000} rows={3} hint={t('enq.noPapers')} />
        <CheckField name="mine" required label={t('enq.mine')} />
        <CheckField name="agree" required label={t('enq.careConsent', { tenant })} />
        <SubmitButton block size="lg">{t('enq.careSend')}</SubmitButton>
      </ActionForm>
    </div>
  )
}
