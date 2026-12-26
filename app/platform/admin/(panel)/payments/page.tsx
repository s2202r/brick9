import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { TextField } from '@/components/forms/field'
import { FormSheet } from '@/components/forms/form-sheet'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { EmptyState, PageTitle } from '@/components/ui/states'
import { billRupees } from '@/lib/domain/credit-total'
import { showDateTime } from '@/lib/domain/time'
import { adminDb } from '@/lib/server/admin-reads'
import { getT, isMessageKey, pageTitle } from '@/lib/server/lang'
import { answerTransfer, settleEvent } from '@/lib/server/platform-admin'

export const generateMetadata = pageTitle('admin.payments')

const when = (iso: string) => `${showDateTime(iso, 'UTC', 'en')} UTC`

export default async function AdminPayments() {
  const [t, db] = [await getT(), await adminDb()]
  const [payments, events, transfers] = await Promise.all([
    db.from('payments').select('id, status, credits, total_paise, order_id, provider_payment_id, last_problem, created_at, tenants(name), invoices(number)').order('created_at', { ascending: false }).limit(200),
    db.from('webhook_events').select('event_id, kind, outcome, order_id, provider_payment_id, created_at').is('handled_at', null).order('created_at', { ascending: false }).limit(100),
    db.from('bank_transfers').select('id, status, credits, amount_paise, payment_id, reference, answer, created_at, tenants(name)').order('created_at', { ascending: false }).limit(200),
  ])
  const failed = payments.error ?? events.error ?? transfers.error
  if (failed) throw new Error(failed.message)
  const [waiting, answered] = [transfers.data!.filter((b) => b.status === 'waiting'), transfers.data!.filter((b) => b.status !== 'waiting')]
  return (
    <>
      <PageTitle title={t('admin.payments')} help={t('admin.paymentsHelp')} />
      {waiting.length > 0 && (
        <section className="mb-9">
          <h2 className="text-xl font-bold">{t('admin.transfers')}</h2>
          <p className="mt-1 max-w-[60ch] text-ink-soft">{t('admin.transfersHelp')}</p>
          <ul className="mt-4 space-y-4">
            {waiting.map((b) => (
              <li key={b.id} className="card p-5">
                <div className="flex items-start justify-between gap-3 leading-snug"><div><p className="text-lg font-bold">{b.tenants?.name}</p><p className="tnum text-ink-soft">{when(b.created_at)}</p></div><p className="tnum wide text-right text-2xl font-extrabold">{billRupees(b.amount_paise)}</p></div>
                <p className="tnum mt-3 text-lg font-semibold">{t('admin.nCredits', { n: b.credits })} · UTR <span className="wrap-anywhere">{b.reference}</span></p>
                <p className="mt-1 text-ink-soft">{t(b.payment_id ? 'admin.transferBill' : 'admin.transferNoBill')}</p>
                <div className="mt-4 grid gap-2 sm:grid-cols-3">
                  <Button asChild variant="secondary"><a href={`/admin/payments/proof/${b.id}`} target="_blank" rel="noreferrer">{t('admin.proof')}</a></Button>
                  <ActionForm action={answerTransfer} confirm={t('admin.approveAsk', { n: b.credits, amount: billRupees(b.amount_paise) })}><input type="hidden" name="transfer" value={b.id} /><input type="hidden" name="approve" value="yes" /><SubmitButton block>{t('admin.approve')}</SubmitButton></ActionForm>
                  <FormSheet title={t('admin.refuse')} trigger={<Button variant="quiet">{t('admin.refuse')}</Button>} action={answerTransfer} submit={t('admin.refuse')}>
                    <input type="hidden" name="transfer" value={b.id} /><input type="hidden" name="approve" value="no" />
                    <TextField label={t('admin.refuseWhy')} name="answer" required minLength={3} maxLength={300} rows={3} />
                  </FormSheet>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {events.data!.length > 0 && (
        <section className="mb-9">
          <h2 className="text-xl font-bold">{t('admin.look')}</h2>
          <ul className="mt-3 panel">
            {events.data!.map((e) => {
              const key = `admin.event.${e.outcome}`
              return (
                <li key={e.event_id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3 leading-snug">
                  <span className="min-w-0 flex-1 basis-64"><span className="block font-semibold">{isMessageKey(key) ? t(key) : e.outcome}</span><span className="tnum block wrap-anywhere text-ink-soft">{[e.kind, e.order_id, e.provider_payment_id].filter(Boolean).join(' · ')}<br />{when(e.created_at)}</span></span>
                  <ActionForm action={settleEvent} confirm={t('admin.settleAsk')}><input type="hidden" name="event" value={e.event_id} /><SubmitButton size="sm" variant="secondary">{t('admin.settle')}</SubmitButton></ActionForm>
                </li>
              )
            })}
          </ul>
        </section>
      )}
      {payments.data!.length === 0 ? <EmptyState title={t('admin.noPayments')} /> : (
        <ul className="panel">
          {payments.data!.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3 leading-snug">
              <span className="min-w-0 flex-1 basis-56"><span className="block font-semibold">{p.tenants?.name} · {t('admin.nCredits', { n: p.credits })}</span><span className="tnum block wrap-anywhere text-ink-soft">{[p.invoices[0]?.number, p.provider_payment_id ?? p.order_id, when(p.created_at)].filter(Boolean).join(' · ')}</span></span>
              <Chip tone={p.status === 'paid' ? 'success' : p.last_problem ? 'danger' : 'neutral'}>{p.status === 'paid' ? t('admin.paid') : (p.last_problem ?? t('admin.notPaid'))}</Chip>
              <span className="tnum text-lg font-bold">{billRupees(p.total_paise)}</span>
            </li>
          ))}
        </ul>
      )}
      {answered.length > 0 && (
        <section className="mt-9">
          <h2 className="text-xl font-bold">{t('admin.transfersDone')}</h2>
          <ul className="mt-3 panel">
            {answered.map((b) => <li key={b.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3 leading-snug"><span className="min-w-0 flex-1 basis-56"><span className="block font-semibold">{b.tenants?.name} · {t('admin.nCredits', { n: b.credits })}</span><span className="tnum block wrap-anywhere text-ink-soft"><a className="underline underline-offset-4" href={`/admin/payments/proof/${b.id}`} target="_blank" rel="noreferrer">{b.reference}</a> · {when(b.created_at)}{b.answer && ` · ${b.answer}`}</span></span><Chip tone={b.status === 'approved' ? 'success' : 'danger'}>{t(b.status === 'approved' ? 'admin.approved' : 'admin.refused')}</Chip><span className="tnum text-lg font-bold">{billRupees(b.amount_paise)}</span></li>)}
          </ul>
        </section>
      )}
    </>
  )
}
