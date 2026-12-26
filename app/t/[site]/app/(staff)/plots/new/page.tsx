import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { EmptyState, PageTitle, PermissionDenied } from '@/components/ui/states'
import { t } from '@/lib/i18n'
import { staffPage } from '@/lib/server/access'
import { getSite } from '@/lib/server/site'
import { PlotForm, type AreaOption } from './plot-form'

export const metadata = { title: t('plots.add') }

export default async function NewPlot({ params }: { params: Promise<{ site: string }> }) {
  const site = await getSite((await params).site)
  const staff = await staffPage(site, ['owner', 'manager'])
  if (!staff) return <PermissionDenied />
  const { data, error } = await staff.db.from('tenant_locations')
    .select('locations!inner(id, name_en, level, is_active, parent:parent_id(id, name_en, is_active, parent:parent_id(is_active, parent:parent_id(is_active))))')
    .eq('tenant_id', site.tenantId).eq('locations.level', 'area').order('sort_order')
  if (error) throw new Error(error.message)
  // Hide areas that are off, or that sit in a city, district or state that is off. The database refuses them too.
  const usable = data.map((r) => r.locations).filter((l) => l.is_active && l.parent?.is_active && l.parent.parent?.is_active && l.parent.parent.parent?.is_active)

  // Units differ by district, so one lookup per city is enough.
  const cityIds = [...new Set(usable.map((l) => l.parent!.id))]
  const unitsByCity = new Map(await Promise.all(cityIds.map(async (id) => {
    const { data: units, error: unitError } = await staff.db.rpc('units_for_location', { p_location: id })
    if (unitError) throw new Error(unitError.message)
    return [id, units.map((u) => ({ id: u.id, name: u.name_en, factor: u.sqm_factor, isDefault: u.is_default }))] as const
  })))
  const areas: AreaOption[] = usable.map((l) => ({ id: l.id, name: l.name_en, city: l.parent!.name_en, units: unitsByCity.get(l.parent!.id)! })).filter((a) => a.units.length > 0)

  return (
    <>
      <PageTitle title={t('plots.add')} help={t('plots.draftHelp')} />
      {areas.length === 0
        ? <EmptyState title={t('plots.noAreas')} help={t('plots.noAreasHelp')} action={staff.membership.role === 'owner' && <Button asChild><Link href="/app/settings/locations">{t('nav.areas')}</Link></Button>} />
        : <PlotForm areas={areas} scenery={site.scenery} />}
    </>
  )
}
