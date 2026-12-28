import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { KindChoice, TradeChoice } from '@/components/forms/trade-choice'
import { PageTitle, PermissionDenied } from '@/components/ui/states'
import { staffPage } from '@/lib/server/access'
import { getT, pageTitle } from '@/lib/server/lang'
import { getSite } from '@/lib/server/site'
import { saveBusiness } from '@/lib/server/trades'

export const generateMetadata = pageTitle('nav.business')

export default async function Business({ params }: { params: Promise<{ site: string }> }) {
  const t = await getT()
  const site = await getSite((await params).site)
  const staff = await staffPage(site, ['owner'])
  if (!staff) return <PermissionDenied />
  const [trades, mine] = await Promise.all([
    staff.db.from('trades').select('id, name_en, name_hi, is_active').order('sort_order').order('name_en'),
    staff.db.from('tenant_trades').select('trade_id').eq('tenant_id', site.tenantId),
  ])
  if (trades.error ?? mine.error) throw new Error((trades.error ?? mine.error)!.message)
  const chosen = mine.data!.map((x) => x.trade_id)
  return (
    <>
      <PageTitle title={t('nav.business')} help={t('business.help')} />
      <ActionForm action={saveBusiness} className="space-y-7">
        <KindChoice label={t('business.property')} name="role" value={site.sells ?? 'none'} options={(['dealer', 'developer', 'none'] as const).map((k) => ({ value: k, label: t(`business.${k}`), help: t(`business.${k}Help`) }))} />
        <TradeChoice label={t('business.trades')} hint={t('business.tradesHelp')} chosen={chosen} trades={trades.data!.filter((x) => x.is_active || chosen.includes(x.id)).map((x) => ({ id: x.id, label: t.place(x) }))} />
        <SubmitButton block size="lg">{t('common.save')}</SubmitButton>
      </ActionForm>
    </>
  )
}
