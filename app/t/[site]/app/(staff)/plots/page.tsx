import Link from 'next/link'
import { PlotOutline } from '@/components/plot/plot-outline'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { EmptyState, PageTitle, PermissionDenied } from '@/components/ui/states'
import { formatPriceShort } from '@/lib/domain/money'
import { t } from '@/lib/i18n'
import { staffPage } from '@/lib/server/access'
import { getSite } from '@/lib/server/site'

export const metadata = { title: t('nav.plots') }

export default async function Plots({ params }: { params: Promise<{ site: string }> }) {
  const site = await getSite((await params).site)
  const staff = await staffPage(site)
  if (!staff) return <PermissionDenied />
  const { data, error } = await staff.db.from('plots')
    .select('id, code, size_entered, price_paise, status, land_units(name_en), locations(name_en, parent:parent_id(name_en))')
    .eq('tenant_id', site.tenantId).order('created_at', { ascending: false }).limit(200)
  if (error) throw new Error(error.message)
  const add = staff.membership.role !== 'agent' && <Button asChild><Link href="/app/plots/new">{t('plots.add')}</Link></Button>
  const words = { lakh: t('unit.lakh'), crore: t('unit.crore') }
  return (
    <>
      <PageTitle title={t('nav.plots')} action={data.length > 0 && add} />
      {data.length === 0 && <EmptyState title={t('plots.empty')} help={t(add ? 'plots.emptyHelp' : 'plots.emptyAgent')} action={add} />}
      <ul className="divide-y divide-line">
        {data.map((p) => (
          <li key={p.id}>
            <Link href={`/app/plots/${p.id}`} className="flex items-center gap-4 py-3">
            <PlotOutline className="size-14" state={p.status === 'published' ? 'done' : 'empty'} label={p.size_entered < 10_000 ? String(Math.round(p.size_entered)) : undefined} />
            <div className="min-w-0 flex-1 leading-snug">
              <p className="tnum text-lg font-bold">{formatPriceShort(p.price_paise, words)}</p>
              <p className="tnum text-ink-soft">{p.size_entered.toLocaleString('en-IN')} {p.land_units?.name_en} · {p.locations?.name_en}, {p.locations?.parent?.name_en}</p>
            </div>
            <div className="text-right"><p className="font-medium">{p.code.toUpperCase()}</p><Chip tone={p.status === 'published' ? 'success' : 'neutral'}>{t(`plotStatus.${p.status}`)}</Chip></div>
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}
