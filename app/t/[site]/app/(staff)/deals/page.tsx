import Link from 'next/link'
import { Hologram } from '@/components/art/hologram'
import { Chip } from '@/components/ui/chip'
import { Button } from '@/components/ui/button'
import { EmptyState, PageTitle, PermissionDenied } from '@/components/ui/states'
import { formatPriceShort } from '@/lib/domain/money'
import { getT, pageTitle } from '@/lib/server/lang'
import { staffPage } from '@/lib/server/access'
import { getSite } from '@/lib/server/site'

export const generateMetadata = pageTitle('nav.deals')

export default async function Deals({ params }: { params: Promise<{ site: string }> }) {
  const t = await getT()
  const site = await getSite((await params).site)
  const staff = await staffPage(site, ['owner', 'manager'])
  if (!staff) return <PermissionDenied />
  const { data, error } = await staff.db.from('deals').select('id, price_paise, for_rent, ended_at, status, plots(code, property_type, front_m, depth_m, locations(name_en, name_hi)), leads(name)').eq('tenant_id', site.tenantId).order('created_at', { ascending: false }).limit(200)
  if (error) throw new Error(error.message)
  const words = { lakh: t('unit.lakh'), crore: t('unit.crore') }
  return (
    <>
      <PageTitle wide title={t('nav.deals')} />
      {data.length === 0 && <EmptyState title={t('deals.empty')} help={t('deals.emptyHelp')} action={<Button asChild><Link href="/app/leads">{t('nav.leads')}</Link></Button>} />}
      <ul className="panel">
        {data.map((d) => (
          <li key={d.id}><Link href={`/app/deals/${d.id}`} className="flex min-h-16 items-center gap-4 py-3 leading-snug">
            {d.plots && <Hologram type={d.plots.property_type} code={d.plots.code} frontM={d.plots.front_m} depthM={d.plots.depth_m} className="relative h-15 w-20 shrink-0 rounded-md" />}
            <span className="min-w-0 flex-1"><span className="tnum block text-lg font-bold">{d.for_rent ? t('price.month', { price: formatPriceShort(d.price_paise, words) }) : formatPriceShort(d.price_paise, words)}</span><span className="block text-ink-soft">{d.plots?.code.toUpperCase()} · {t.place(d.plots?.locations)} · {d.leads?.name}</span></span>
            <Chip tone={d.status === 'active' && !d.ended_at ? 'success' : 'neutral'}>{t(d.ended_at ? 'deals.ended' : `deals.${d.status as 'active'}`)}</Chip>
          </Link></li>
        ))}
      </ul>
    </>
  )
}
