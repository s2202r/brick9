import Link from 'next/link'
import { BankTransfer } from '@/components/billing/bank-transfer'
import { BuyCredits } from '@/components/billing/buy-credits'
import { Field, SelectField, TextField } from '@/components/forms/field'
import { FormSheet } from '@/components/forms/form-sheet'
import { Button } from '@/components/ui/button'
import { PageTitle, PermissionDenied } from '@/components/ui/states'
import { Chip } from '@/components/ui/chip'
import { bankDetails } from '@/lib/domain/billing'
import { billRupees } from '@/lib/domain/credit-total'
import { showDateTime } from '@/lib/domain/time'
import { staffPage } from '@/lib/server/access'
import { saveBillingDetails } from '@/lib/server/account'
import { getT, isMessageKey, pageTitle } from '@/lib/server/lang'
import { paymentProvider } from '@/lib/server/payments'
import { platformTerms } from '@/lib/server/public'
import { getSite } from '@/lib/server/site'
import { timeZoneOf } from '@/lib/server/time'

export const generateMetadata = pageTitle('nav.credits')

export default async function Credits({ params }: { params: Promise<{ site: string }> }) {
  const t = await getT()
  const site = await getSite((await params).site)
  const staff = await staffPage(site, ['owner'])
  if (!staff) return <PermissionDenied />
  const { db } = staff
  const [ledger, sum, bill, states, tenant, settings, bankRow, transfers, terms, zone] = await Promise.all([
    db.from('credit_ledger').select('id, kind, delta, note, created_at, plot_id, plots(code)').eq('tenant_id', site.tenantId).order('created_at', { ascending: false }).limit(50),
    db.rpc('credits_left', { p_tenant: site.tenantId }),
    db.from('billing_details').select('name, address, state_code, gstin').eq('tenant_id', site.tenantId).maybeSingle(),
    db.from('gst_states').select('code, name_en').order('name_en'),
    db.from('tenants').select('billing_exempt').eq('id', site.tenantId).single(),
    db.from('tenant_settings').select('legal_name, address').eq('tenant_id', site.tenantId).single(),
    db.rpc('bank_details', { p_tenant: site.tenantId }), db.from('bank_transfers').select('id, credits, amount_paise, reference, status, answer, created_at').eq('tenant_id', site.tenantId).order('created_at', { ascending: false }).limit(20),
    platformTerms(), timeZoneOf(site.tenantId),
  ])
  const failed = ledger.error ?? sum.error ?? bill.error ?? states.error ?? tenant.error ?? settings.error ?? bankRow.error ?? transfers.error
  if (failed) throw new Error(failed.message)
  const provider = paymentProvider()
  const running = site.status !== 'suspended'
  const [open, bank] = [provider !== null && terms.open && running, running ? (bankDetails.safeParse(bankRow.data).data ?? null) : null]
  // Without a price there is nothing to make a bill from, so the billing address can wait.
  const price = terms.open && bill.data ? { pricePaise: terms.pricePaise!, gstBps: terms.gstBps!, sameState: bill.data.state_code === terms.seller!.stateCode } : null
  const details = (
    <FormSheet title={t('credits.billTo')} trigger={<Button variant={bill.data ? 'secondary' : 'primary'} size={bill.data ? 'sm' : 'lg'} block={!bill.data}>{t(bill.data ? 'common.edit' : 'credits.addBill')}</Button>} action={saveBillingDetails} submit={t('common.save')}>
      <Field label={t('credits.billName')} name="name" required maxLength={160} defaultValue={bill.data?.name ?? (settings.data!.legal_name || site.name)} />
      <TextField label={t('credits.billAddress')} name="address" required minLength={5} maxLength={400} rows={3} defaultValue={bill.data?.address ?? settings.data!.address} />
      <SelectField label={t('credits.billState')} name="state" required defaultValue={bill.data?.state_code ?? ''}><option value="" disabled>{t('common.choose')}</option>{states.data!.map((s) => <option key={s.code} value={s.code}>{s.name_en}</option>)}</SelectField>
      <Field label={t('credits.gstin')} name="gstin" maxLength={15} autoCapitalize="characters" autoComplete="off" defaultValue={bill.data?.gstin ?? ''} hint={t('credits.gstinHelp')} />
    </FormSheet>
  )
  return (
    <>
      <PageTitle title={t('nav.credits')} help={t('credits.help', { days: terms.days })} />
      <section className="survey rounded-xl bg-accent p-6 text-on-accent shadow-lift">
        {tenant.data!.billing_exempt
          ? <p className="text-2xl leading-snug font-bold">{t('credits.exempt')}</p>
          : <><p className="tnum wide text-7xl leading-none font-extrabold">{sum.data}</p><p className="mt-2 text-lg font-medium">{t('credits.left')}</p></>}
      </section>

      {!tenant.data!.billing_exempt && (
        <section className="mt-8">
          <h2 className="mb-3 text-2xl font-bold">{t('credits.buy')}</h2>
          {!open && !bank ? <p className="rounded-md bg-warning-soft px-4 py-3 font-medium text-warning">{t('error.buying_closed')}</p>
            : terms.open && !bill.data ? <div className="card p-5"><p className="mb-4">{t('credits.billFirst')}</p>{details}</div>
              : (
                <div className="space-y-5">
                {open && provider && bill.data && price && <div className="card p-5">
                  {provider.testMode && <p className="mb-4 rounded-md bg-warning-soft px-4 py-3 font-medium text-warning">{t('credits.testMode')}</p>}
                  <div className="mb-5 flex items-start justify-between gap-4 border-b border-line pb-4 leading-snug"><p><span className="block text-ink-soft">{t('credits.billTo')}</span><span className="block font-semibold">{bill.data.name}</span>{bill.data.gstin && <span className="block text-ink-soft">{bill.data.gstin}</span>}</p>{details}</div>
                  <BuyCredits pricePaise={terms.pricePaise!} gstBps={terms.gstBps!} sameState={price.sameState} />
                </div>}
                {bank && <div className="card p-5">
                  <h3 className="mb-1 text-xl font-bold">{t('bank.title')}</h3>
                  <p className="mb-5 text-ink-soft">{t('bank.help')}</p>
                  {!open && bill.data && price && <div className="mb-5 flex items-start justify-between gap-4 border-b border-line pb-4 leading-snug"><p><span className="block text-ink-soft">{t('credits.billTo')}</span><span className="block font-semibold">{bill.data.name}</span></p>{details}</div>}
                  <BankTransfer bank={bank} price={price} />
                </div>}
                </div>
              )}
        </section>
      )}

      {transfers.data!.length > 0 && (
        <section className="mt-9">
          <h2 className="mb-3 text-2xl font-bold">{t('bank.yours')}</h2>
          <ul className="panel">
            {transfers.data!.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3 leading-snug">
                <span className="min-w-0 flex-1 basis-52"><span className="tnum block font-semibold">{t('bank.line', { n: b.credits, amount: billRupees(b.amount_paise) })}</span><span className="tnum block wrap-anywhere text-ink-soft">{b.reference} · {showDateTime(b.created_at, zone, t.lang)}</span>{b.answer && <span className="block">{b.answer}</span>}</span>
                <Chip tone={b.status === 'approved' ? 'success' : b.status === 'refused' ? 'danger' : 'warning'}>{t(`bank.is.${b.status as 'waiting'}`)}</Chip>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-9">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl font-bold">{t('credits.history')}</h2><Link href="/app/settings/invoices" className="inline-flex min-h-11 items-center font-medium text-accent-text underline underline-offset-4">{t('nav.invoices')}</Link></div>
        {ledger.data!.length === 0 ? <p className="text-ink-soft">{t('credits.none')}</p> : (
          <ul className="panel">
            {ledger.data!.map((l) => {
              const key = `credits.kind.${l.kind}`
              return (
                <li key={l.id} className="flex items-center gap-4 py-3 leading-snug">
                  <span className="min-w-0 flex-1"><span className="block font-semibold">{isMessageKey(key) ? t(key) : l.kind}{l.plots && <> · <Link className="underline decoration-line-strong underline-offset-4" href={`/app/plots/${l.plot_id}`}>{l.plots.code.toUpperCase()}</Link></>}</span>
                    <span className="tnum block text-ink-soft">{showDateTime(l.created_at, zone, t.lang)}{l.kind === 'adjust' && ` · ${l.note}`}</span></span>
                  <span className="tnum text-xl font-bold">{l.delta > 0 ? `+${l.delta}` : l.delta === 0 ? '0' : `−${-l.delta}`}</span>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </>
  )
}
