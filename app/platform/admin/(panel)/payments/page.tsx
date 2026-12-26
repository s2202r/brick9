import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { Chip } from '@/components/ui/chip'
import { EmptyState, PageTitle } from '@/components/ui/states'
import { billRupees } from '@/lib/domain/credit-total'
import { showDateTime } from '@/lib/domain/time'
import { adminDb } from '@/lib/server/admin-reads'
import { getT, isMessageKey, pageTitle } from '@/lib/server/lang'
import { settleEvent } from '@/lib/server/platform-admin'

export const generateMetadata = pageTitle('admin.payments')

const when = (iso: string) => `${showDateTime(iso, 'UTC', 'en')} UTC`

export default async function AdminPayments() {
  const [t, db] = [await getT(), await adminDb()]
  const [payments, events] = await Promise.all([
    db.from('payments').select('id, status, credits, total_paise, order_id, provider_payment_id, last_problem, created_at, tenants(name), invoices(number)').order('created_at', { ascending: false }).limit(200),
    db.from('webhook_events').select('event_id, kind, outcome, order_id, provider_payment_id, created_at').is('handled_at', null).order('created_at', { ascending: false }).limit(100),
  ])
  if (payments.error ?? events.error) throw new Error((payments.error ?? events.error)!.message)
  return (
    <>
      <PageTitle title={t('admin.payments')} help={t('admin.paymentsHelp')} />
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
    </>
  )
}
