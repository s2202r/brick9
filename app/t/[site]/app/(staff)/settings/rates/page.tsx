import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { Field } from '@/components/forms/field'
import { PageTitle, PermissionDenied } from '@/components/ui/states'
import { bpsToPercent } from '@/lib/domain/visits'
import { getT, pageTitle } from '@/lib/server/lang'
import { staffPage } from '@/lib/server/access'
import { saveRates } from '@/lib/server/settings'
import { getSite } from '@/lib/server/site'

export const generateMetadata = pageTitle('nav.rates')

export default async function Rates({ params }: { params: Promise<{ site: string }> }) {
  const t = await getT()
  const site = await getSite((await params).site)
  const staff = await staffPage(site, ['owner'])
  if (!staff) return <PermissionDenied />
  const [rates, settings] = await Promise.all([
    staff.db.from('tenant_rates').select('*').eq('tenant_id', site.tenantId).single(),
    staff.db.from('tenant_settings').select('lead_claim_days, max_leads_per_agent_day').eq('tenant_id', site.tenantId).single(),
  ])
  if (rates.error ?? settings.error) throw new Error((rates.error ?? settings.error)!.message)
  const r = rates.data!
  const percent = { type: 'number', inputMode: 'decimal', step: '0.01', min: 0, max: 100 } as const
  return (
    <>
      <PageTitle title={t('nav.rates')} help={t('rates.help')} />
      <ActionForm action={saveRates} className="space-y-5">
        <Field {...percent} label={t('rates.buyer')} name="buyer" required defaultValue={bpsToPercent(r.buyer_brokerage_bps)} />
        <Field {...percent} label={t('rates.seller')} name="seller" required defaultValue={bpsToPercent(r.seller_brokerage_bps)} hint={t('rates.sellerHelp')} />
        <Field {...percent} label={t('rates.own')} name="own" required defaultValue={bpsToPercent(r.agent_share_own_bps)} hint={t('rates.shareHelp')} />
        <Field {...percent} label={t('rates.company')} name="company" defaultValue={r.agent_share_company_bps === null ? '' : bpsToPercent(r.agent_share_company_bps)} hint={`${t('rates.shareHelp')} ${t('rates.companyHelp')}`} />
        <h2 className="pt-3 text-xl font-bold">{t('rates.rent')}</h2>
        <Field {...percent} max={300} label={t('rates.rentBuyer')} name="rent_buyer" required defaultValue={bpsToPercent(r.rent_buyer_bps)} hint={t('rates.rentHelp')} />
        <Field {...percent} max={300} label={t('rates.rentSeller')} name="rent_seller" required defaultValue={bpsToPercent(r.rent_seller_bps)} hint={t('rates.sellerHelp')} />
        <h2 className="pt-3 text-xl font-bold">{t('rates.leads')}</h2>
        <Field label={t('rates.claim')} name="claim_days" type="number" inputMode="numeric" min={1} max={365} required defaultValue={settings.data!.lead_claim_days} />
        <Field label={t('rates.max')} name="max_leads" type="number" inputMode="numeric" min={1} max={500} required defaultValue={settings.data!.max_leads_per_agent_day} />
        <p className="rounded-lg bg-sunken px-4 py-3">{t('leads.numbersNote')}</p>
        <SubmitButton block size="lg">{t('common.save')}</SubmitButton>
      </ActionForm>
    </>
  )
}
