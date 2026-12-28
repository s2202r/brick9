import { z } from 'zod'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { Field, TextField } from '@/components/forms/field'
import { SwitchFields } from '@/components/forms/switch-fields'
import { CARE_KINDS } from '@/lib/domain/care'
import { platformTerms } from '@/lib/server/public'
import { PageTitle } from '@/components/ui/states'
import { bankDetails } from '@/lib/domain/billing'
import { showDateTime } from '@/lib/domain/time'
import { adminDb } from '@/lib/server/admin-reads'
import { getT, pageTitle } from '@/lib/server/lang'
import { saveBankDetails, saveCareCredits, saveTradeCredits, saveBillingSettings } from '@/lib/server/platform-admin'

export const generateMetadata = pageTitle('admin.credits')

const seller = z.object({ name: z.string(), address: z.string(), gstin: z.string(), sac: z.string(), email: z.string().default(''), phone: z.string().default('') }).partial()

export default async function AdminCredits() {
  const [t, db] = [await getT(), await adminDb()]
  const [terms, settings, ledger] = await Promise.all([platformTerms(), db.from('platform_settings').select('key, value'), db.from('credit_ledger').select('id, kind, delta, note, created_at, tenants(name)').order('created_at', { ascending: false }).limit(50)])
  if (settings.error ?? ledger.error) throw new Error((settings.error ?? ledger.error)!.message)
  const of = (key: string) => settings.data!.find((s) => s.key === key)?.value
  const num = (key: string, by = 1) => { const v = of(key); return typeof v === 'number' ? v / by : undefined }
  const s = seller.safeParse(of('seller')).data ?? {}
  const bank = bankDetails.safeParse(of('bank')).data
  const prefix = of('invoice_prefix')
  return (
    <>
      <PageTitle title={t('admin.credits')} help={t('admin.creditsHelp')} />
      {num('listing_price_paise') === undefined && <p className="mb-5 rounded-md bg-warning-soft px-4 py-3 font-medium text-warning">{t('admin.priceMissing')}</p>}
      <ActionForm action={saveBillingSettings} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('admin.price')} name="price" type="number" step="0.01" min={1} required defaultValue={num('listing_price_paise', 100)} hint={t('admin.priceHelp')} />
          <Field label={t('admin.days')} name="days" type="number" min={1} max={365} required defaultValue={num('listing_days')} />
          <Field label={t('admin.free')} name="free" type="number" min={0} max={100} required defaultValue={num('free_credits')} />
        </div>
        <h2 className="pt-4 text-xl font-bold">{t('admin.seller')}</h2>
        <Field label={t('admin.legalName')} name="name" required maxLength={160} defaultValue={s.name} />
        <TextField label={t('admin.address')} name="address" required minLength={5} maxLength={400} rows={3} defaultValue={s.address} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('admin.prefix')} name="prefix" required maxLength={4} pattern="[A-Za-z0-9]{1,4}" defaultValue={typeof prefix === 'string' ? prefix : ''} hint={t('admin.prefixHelp')} />
          <Field label={t('admin.email')} name="email" type="email" defaultValue={s.email} />
          <Field label={t('admin.phone')} name="phone" type="tel" defaultValue={s.phone} />
        </div>
        <SwitchFields name="registered" label={t('admin.registered')} startOn={!!s.gstin}
          on={<div className="grid gap-4 sm:grid-cols-2">
            <Field label="GSTIN" name="gstin" required maxLength={15} autoCapitalize="characters" defaultValue={s.gstin} />
            <Field label={t('admin.sac')} name="sac" required inputMode="numeric" pattern="\d{4,8}" defaultValue={s.sac} hint={t('admin.sacHelp')} />
            <Field label={t('admin.gst')} name="gst" type="number" step="0.01" min={0} max={100} required defaultValue={s.gstin ? num('gst_bps', 100) : undefined} hint={t('admin.gstHelp')} />
          </div>}
          off={<p className="text-ink-soft">{t('admin.notRegistered')}</p>} />
        <SubmitButton block size="lg">{t('common.save')}</SubmitButton>
      </ActionForm>
      <section className="mt-10">
        <h2 className="text-xl font-bold">{t('admin.care')}</h2>
        <p className="mt-1 mb-4 max-w-[60ch] text-ink-soft">{t('admin.careHelp')}</p>
        <ActionForm action={saveCareCredits} className="card space-y-4 p-5">
          <div className="grid gap-4 sm:grid-cols-3">{CARE_KINDS.map((k) => <Field key={k} label={t(`care.kind.${k}`)} name={k} type="number" min={0} max={50} required defaultValue={terms.care[k]} />)}</div>
          <SubmitButton block size="lg">{t('admin.careSave')}</SubmitButton>
        </ActionForm>
      </section>
      <section className="mt-10">
        <h2 className="text-xl font-bold">{t('admin.tradeCredits')}</h2>
        <p className="mt-1 mb-4 max-w-[60ch] text-ink-soft">{t('admin.tradeCreditsHelp', { days: terms.days })}</p>
        <ActionForm action={saveTradeCredits} className="card space-y-4 p-5">
          <Field label={t('admin.tradeCreditsLabel')} name="credits" type="number" min={0} max={50} required defaultValue={terms.trade} />
          <SubmitButton block size="lg">{t('admin.tradeCreditsSave')}</SubmitButton>
        </ActionForm>
      </section>
      <section className="mt-10">
        <h2 className="text-xl font-bold">{t('admin.bank')}</h2>
        <p className="mt-1 mb-4 max-w-[60ch] text-ink-soft">{t('admin.bankHelp')}</p>
        <ActionForm action={saveBankDetails} className="card space-y-4 p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('admin.bankName')} name="name" maxLength={160} autoComplete="off" defaultValue={bank?.name} />
            <Field label={t('admin.bankBank')} name="bank" maxLength={120} autoComplete="off" defaultValue={bank?.bank} />
            <Field label={t('admin.bankAccount')} name="account" inputMode="numeric" maxLength={30} autoComplete="off" defaultValue={bank?.account} />
            <Field label="IFSC" name="ifsc" maxLength={11} autoCapitalize="characters" autoComplete="off" defaultValue={bank?.ifsc} />
            <Field label={t('admin.bankUpi')} name="upi" maxLength={160} autoComplete="off" autoCapitalize="none" defaultValue={bank?.upi} />
          </div>
          <TextField label={t('admin.bankNote')} name="note" maxLength={300} rows={2} defaultValue={bank?.note} hint={t('admin.bankNoteHelp')} />
          <SubmitButton block size="lg">{t('admin.bankSave')}</SubmitButton>
        </ActionForm>
      </section>
      <section className="mt-9">
        <h2 className="text-xl font-bold">{t('admin.ledger')}</h2>
        <ul className="mt-3 panel">{ledger.data!.map((l) => <li key={l.id} className="flex items-center justify-between gap-4 py-3 leading-snug"><span><span className="font-semibold">{l.tenants?.name}</span> · {l.kind}{l.note && ` · ${l.note}`}<span className="tnum block text-ink-soft">{showDateTime(l.created_at, 'UTC', 'en')} UTC</span></span><span className="tnum text-lg font-bold">{l.delta}</span></li>)}</ul>
      </section>
    </>
  )
}
