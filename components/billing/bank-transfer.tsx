'use client'
import { Landmark } from 'lucide-react'
import { useState } from 'react'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { Field } from '@/components/forms/field'
import { FileField } from '@/components/forms/file-field'
import { Button } from '@/components/ui/button'
import { CopyText } from '@/components/ui/copy-text'
import { billRupees, creditTotal } from '@/lib/domain/credit-total'
import type { BankDetails } from '@/lib/domain/billing'
import { useT } from '@/lib/i18n/client'
import { submitTransfer } from '@/lib/server/account'

type Price = { pricePaise: number; gstBps: number; sameState: boolean }

/** Send the money, then show it was sent. Credits come only after a person has looked in the bank account. */
export function BankTransfer({ bank, price }: { bank: BankDetails; price: Price | null }) {
  const t = useT()
  const [n, setN] = useState('5')
  const count = /^\d+$/.test(n) ? Math.min(500, Number(n)) : 0
  const sum = price && creditTotal(count, price.pricePaise, price.gstBps, price.sameState)
  const rows = [[t('bank.name'), bank.name], [t('bank.account'), bank.account], ['IFSC', bank.ifsc], [t('bank.bank'), bank.bank], ['UPI', bank.upi]].filter((r) => r[1])
  const upi = bank.upi && `upi://pay?${new URLSearchParams({ pa: bank.upi, pn: bank.name, cu: 'INR', ...(sum && count > 0 && { am: (sum.total / 100).toFixed(2) }) })}`
  return (
    <ActionForm action={submitTransfer} resetOnSuccess className="space-y-6">
      <div>
        <h4 className="mb-3 flex items-center gap-2 text-lg font-bold"><Landmark className="size-5 text-accent-text" aria-hidden />{t('bank.step1')}</h4>
        <Field label={t('credits.howMany')} name="credits" type="number" inputMode="numeric" min={1} max={500} required value={n} onChange={(e) => setN(e.target.value)} />
        {sum && <p className="tnum mt-3 flex justify-between gap-4 text-xl font-bold"><span>{t('credits.total')}</span><span>{billRupees(sum.total)}</span></p>}
        {bank.note && <p className="mt-3 whitespace-pre-line">{bank.note}</p>}
        <dl className="mt-4 divide-y divide-line rounded-lg bg-sunken px-4">
          {rows.map(([k, v]) => <div key={k} className="py-2 leading-snug"><dt className="text-base text-ink-soft">{k}</dt><dd className="flex items-center justify-between gap-3"><span className="tnum min-w-0 font-semibold wrap-anywhere">{v}</span><CopyText text={v!} /></dd></div>)}
        </dl>
        {upi && <Button asChild variant="secondary" block className="mt-3 sm:hidden"><a href={upi}>{t('bank.openUpi')}</a></Button>}
      </div>
      <div className="space-y-4 border-t border-line pt-5">
        <h4 className="text-lg font-bold">{t('bank.step2')}</h4>
        {!price && <Field label={t('bank.amount')} name="amount" type="number" inputMode="decimal" min={1} max={100000000} step="0.01" required />}
        <Field label={t('bank.reference')} name="reference" required minLength={6} maxLength={50} autoComplete="off" autoCapitalize="characters" spellCheck={false} hint={t('bank.referenceHelp')} />
        <FileField label={t('bank.proof')} name="proof" accept="application/pdf,image/*" hint={t('bank.proofHelp')} />
        <SubmitButton block size="lg">{t('bank.send')}</SubmitButton>
      </div>
    </ActionForm>
  )
}
