import Link from 'next/link'
import { Chip } from '@/components/ui/chip'
import { Button } from '@/components/ui/button'
import { EmptyState, PageTitle, PermissionDenied } from '@/components/ui/states'
import { formatPriceShort } from '@/lib/domain/money'
import { t } from '@/lib/i18n'
import { staffPage } from '@/lib/server/access'
import { getSite } from '@/lib/server/site'

export const metadata = { title: t('nav.deals') }

export default async function Deals({ params }: { params: Promise<{ site: string }> }) {
  const site = await getSite((await params).site)
  const staff = await staffPage(site, ['owner', 'manager'])
  if (!staff) return <PermissionDenied />
  const { data, error } = await staff.db.from('deals').select('id, price_paise, status, plots(code, locations(name_en)), leads(name)').eq('tenant_id', site.tenantId).order('created_at', { ascending: false }).limit(200)
  if (error) throw new Error(error.message)
  const words = { lakh: t('unit.lakh'), crore: t('unit.crore') }
  return (
    <>
      <PageTitle title={t('nav.deals')} />
      {data.length === 0 && <EmptyState title={t('deals.empty')} help={t('deals.emptyHelp')} action={<Button asChild><Link href="/app/leads">{t('nav.leads')}</Link></Button>} />}
      <ul className="divide-y divide-line">
        {data.map((d) => (
          <li key={d.id}><Link href={`/app/deals/${d.id}`} className="flex min-h-16 items-center justify-between gap-4 py-3 leading-snug">
            <span><span className="tnum block text-lg font-bold">{formatPriceShort(d.price_paise, words)}</span><span className="block text-ink-soft">{d.plots?.code.toUpperCase()} · {d.plots?.locations?.name_en} · {d.leads?.name}</span></span>
            <Chip tone={d.status === 'active' ? 'success' : 'neutral'}>{t(`deals.${d.status as 'active'}`)}</Chip>
          </Link></li>
        ))}
      </ul>
    </>
  )
}
