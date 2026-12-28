import Link from 'next/link'
import { notFound } from 'next/navigation'
import { z } from 'zod'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { CheckField, Field, SelectField, TextField } from '@/components/forms/field'
import { FormSheet } from '@/components/forms/form-sheet'
import { LinkForm } from '@/components/quotes/link-form'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { PageTitle, PermissionDenied } from '@/components/ui/states'
import { formatRupees } from '@/lib/domain/money'
import { localDate, showDate } from '@/lib/domain/time'
import { bpsToPercent } from '@/lib/domain/visits'
import { getT, pageTitle } from '@/lib/server/lang'
import { staffPage } from '@/lib/server/access'
import { cancelDeal, endTenancy, payCommission, recordReceipt, setDealShare } from '@/lib/server/deals'
import { getSite } from '@/lib/server/site'
import { timeZoneOf } from '@/lib/server/time'

export const generateMetadata = pageTitle('deals.one')

async function Received({ label, got, due }: { label: string; got: number; due: number }) {
  const t = await getT()
  return (
    <div className="py-3">
      <p className="font-semibold">{label}</p>
      <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={due > 0 ? Math.round((got / due) * 100) : 0} className="my-2 h-3 overflow-hidden rounded-sm bg-sunken">
        <div className="h-full bg-success" style={{ width: `${due > 0 ? Math.min(100, (got / due) * 100) : 0}%` }} />
      </div>
      <p className="tnum text-ink-soft">{t('deals.received', { got: formatRupees(got), due: formatRupees(due) })}</p>
    </div>
  )
}

export default async function Deal({ params }: { params: Promise<{ site: string; id: string }> }) {
  const t = await getT()
  const { site: segment, id } = await params
  const site = await getSite(segment)
  const staff = await staffPage(site, ['owner', 'manager'])
  if (!staff) return <PermissionDenied />
  if (!z.uuid().safeParse(id).success) notFound()
  const { db, membership } = staff
  const [deal, terms, receipts, commission, zone] = await Promise.all([
    db.from('deals').select('*, plots(id, code, locations(name_en, name_hi)), leads(id, name)').eq('tenant_id', site.tenantId).eq('id', id).maybeSingle(),
    db.from('deal_terms').select('*').eq('tenant_id', site.tenantId).eq('deal_id', id).maybeSingle(),
    db.from('deal_receipts').select('id, side, amount_paise, received_on').eq('tenant_id', site.tenantId).eq('deal_id', id).order('created_at', { ascending: false }),
    db.from('commissions').select('id, total_paise, payable_paise, paid_paise, status, memberships(display_name)').eq('tenant_id', site.tenantId).eq('deal_id', id).maybeSingle(),
    timeZoneOf(site.tenantId),
  ])
  const failed = deal.error ?? terms.error ?? receipts.error ?? commission.error
  if (failed) throw new Error(failed.message)
  const d = deal.data
  if (!d) notFound()
  const isOwner = membership.role === 'owner'
  const terms_ = terms.data
  const c = commission.data
  const got = (side: string) => receipts.data!.filter((r) => r.side === side).reduce((sum, r) => sum + r.amount_paise, 0)
  const due = c ? c.payable_paise - c.paid_paise : 0
  const today = localDate(new Date(), zone)
  const hidden = <input type="hidden" name="deal" value={d.id} />
  const active = d.status === 'active'
  const side = (s: string) => t(d.for_rent ? (s === 'buyer' ? 'deals.tenant' : 'deals.landlord') : s === 'buyer' ? 'deals.buyer' : 'deals.seller')
  const fee = (s: 'buyer' | 'seller', bps: number) => (d.for_rent ? `${t(s === 'buyer' ? 'rates.rentBuyer' : 'rates.rentSeller')}: ${bpsToPercent(bps)}%` : `${t(s === 'buyer' ? 'deals.buyerSide' : 'deals.sellerSide')} (${bpsToPercent(bps)}%)`)
  return (
    <>
      <PageTitle title={d.for_rent ? t('price.month', { price: formatRupees(d.price_paise) }) : formatRupees(d.price_paise)} help={
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Link className="text-accent-text underline" href={`/app/plots/${d.plots!.id}`}>{d.plots!.code.toUpperCase()} · {t.place(d.plots!.locations)}</Link>
          <Link className="text-accent-text underline" href={`/app/leads/${d.leads!.id}`}>{t(d.for_rent ? 'deals.tenantName' : 'deals.buyerName', { name: d.leads!.name })}</Link>
          <Chip tone={active && !d.ended_at ? 'success' : 'neutral'}>{t(d.ended_at ? 'deals.ended' : `deals.${d.status as 'active'}`)}</Chip>
        </span>
      } />
      {d.for_rent && active && (d.ended_at ? <p className="mb-5 text-ink-soft">{t('deals.endedOn', { date: showDate(localDate(new Date(d.ended_at), zone), t.lang) })}</p>
        : <ActionForm action={endTenancy} confirm={t('deals.endHelp')} className="mb-5">{hidden}<SubmitButton block variant="secondary">{t('deals.end')}</SubmitButton></ActionForm>)}
      {active && <div className="mb-5"><LinkForm id={d.id} kind="review" quiet label={t('quotes.askReview')} /></div>}
      {!isOwner && <p className="text-ink-soft">{t('deals.managerNote')}</p>}
      {isOwner && terms_ && (
        <>
          <section className="panel">
            <Received label={fee('buyer', terms_.buyer_brokerage_bps)} got={got('buyer')} due={terms_.buyer_due_paise} />
            {terms_.seller_due_paise > 0 ? <Received label={fee('seller', terms_.seller_brokerage_bps)} got={got('seller')} due={terms_.seller_due_paise} />
              : <p className="py-3 text-ink-soft">{t(d.for_rent ? 'deals.noAgreementRent' : 'deals.noAgreement')}</p>}
          </section>
          {active && (
            <div className="mt-4">
              <FormSheet title={t('deals.record')} trigger={<Button block size="lg">{t('deals.record')}</Button>} action={recordReceipt} submit={t('common.save')}>
                {hidden}
                <SelectField label={t('deals.side')} name="side" defaultValue="buyer"><option value="buyer">{side('buyer')}</option>{terms_.seller_due_paise > 0 && <option value="seller">{side('seller')}</option>}</SelectField>
                <Field label={t('deals.amount')} name="amount" type="number" inputMode="decimal" step="0.01" min="0.01" required />
                <Field label={t('deals.when')} name="received_on" type="date" required max={today} defaultValue={today} />
                <CheckField name="correction" label={t('deals.correction')} />
              </FormSheet>
            </div>
          )}

          <section className="mt-7">
            <h2 className="text-xl font-bold">{t('commission.title')}</h2>
            {!c ? <p className="mt-1 text-ink-soft">{t('commission.none')}</p> : (
              <div className="mt-2 card p-4">
                <p className="flex items-center justify-between gap-3"><span className="text-lg font-semibold">{c.memberships?.display_name}</span><Chip tone={c.status === 'paid' ? 'success' : c.status === 'payable' || c.status === 'rate_needed' ? 'warning' : 'neutral'}>{t(c.status === 'payable' ? 'commission.st_payable' : c.status === 'paid' ? 'commission.st_paid' : `commission.${c.status as 'waiting'}`)}</Chip></p>
                {c.total_paise !== null && <p className="tnum text-ink-soft">{t('commission.total', { amount: formatRupees(c.total_paise) })} · {t('commission.of', { percent: bpsToPercent(terms_.agent_share_bps ?? 0) })} · {t('commission.paidOwner')} {formatRupees(c.paid_paise)}</p>}
                {active && c.status === 'rate_needed' && (
                  <div className="mt-3"><FormSheet title={t('commission.setShare')} trigger={<Button block>{t('commission.setShare')}</Button>} action={setDealShare} submit={t('common.save')}>
                    {hidden}<Field label={t('commission.share')} name="share" type="number" inputMode="decimal" step="0.01" min="0" max="100" required hint={t('commission.shareHelp')} />
                  </FormSheet></div>
                )}
                {active && due > 0 && (
                  <ActionForm action={payCommission} className="mt-3" confirm={t('commission.payConfirm', { name: c.memberships?.display_name ?? '', amount: formatRupees(due) })}>
                    <input type="hidden" name="commission" value={c.id} /><input type="hidden" name="expected" value={due} />
                    <SubmitButton block>{t('commission.pay', { amount: formatRupees(due) })}</SubmitButton>
                  </ActionForm>
                )}
              </div>
            )}
          </section>

          {receipts.data!.length > 0 && (
            <section className="mt-7">
              <h2 className="text-xl font-bold">{t('deals.history')}</h2>
              <ul className="tnum mt-3 panel">
                {receipts.data!.map((r) => <li key={r.id} className="flex justify-between gap-4 py-3"><span>{showDate(r.received_on, t.lang)} · {side(r.side)}</span><span className="font-semibold">{r.amount_paise < 0 ? '−' : ''}{formatRupees(Math.abs(r.amount_paise))}</span></li>)}
              </ul>
            </section>
          )}
          <p className="mt-6 text-base text-ink-soft">{t('deals.gross')}</p>
          {active && got('buyer') === 0 && got('seller') === 0 && (
            <div className="mt-4"><FormSheet title={t('deals.cancel')} trigger={<Button variant="quiet" block>{t('deals.cancel')}</Button>} action={cancelDeal} submit={t('deals.cancel')}>
              {hidden}<TextField label={t('leads.reason')} name="reason" required minLength={3} maxLength={300} />
            </FormSheet></div>
          )}
        </>
      )}
    </>
  )
}
