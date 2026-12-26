import { notFound } from 'next/navigation'
import { z } from 'zod'
import { PageTitle, PermissionDenied } from '@/components/ui/states'
import { round } from '@/lib/domain/area'
import { getT, pageTitle } from '@/lib/server/lang'
import { staffPage } from '@/lib/server/access'
import { areaOptions } from '@/lib/server/plot-options'
import { getSite } from '@/lib/server/site'
import { PlotForm } from '../../new/plot-form'

export const generateMetadata = pageTitle('plots.edit')

const feet = (m: number | null) => (m === null ? '' : String(round(m / 0.3048, 1)))

export default async function EditPlot({ params }: { params: Promise<{ site: string; id: string }> }) {
  const t = await getT()
  const { site: segment, id } = await params
  const site = await getSite(segment)
  const staff = await staffPage(site, ['owner', 'manager'])
  if (!staff) return <PermissionDenied />
  if (!z.uuid().safeParse(id).success) notFound()
  const [{ data: p, error }, options] = await Promise.all([
    staff.db.from('plots').select('*, land_units(name_en, name_hi, sqm_factor), locations(name_en, name_hi, parent:parent_id(name_en, name_hi))').eq('tenant_id', site.tenantId).eq('id', id).maybeSingle(),
    areaOptions(staff),
  ])
  if (error) throw new Error(error.message)
  if (!p || p.status === 'sold') notFound()
  // The plot's own area may have been switched off since. It still has to show.
  const areas = options.some((a) => a.id === p.location_id) ? options
    : [...options, { id: p.location_id, name: t.place(p.locations), city: t.place(p.locations!.parent), units: [{ id: p.size_unit_id, name: t.place(p.land_units), factor: p.land_units!.sqm_factor, isDefault: true }] }]
  return (
    <>
      <PageTitle title={`${t('plots.edit')}: ${p.code.toUpperCase()}`} />
      <PlotForm areas={areas} scenery={site.scenery} start={{
        id: p.id, landLocked: p.status !== 'draft', area: p.location_id, unit: p.size_unit_id, size: String(p.size_entered), rate: String(p.rate_paise / 100),
        front: feet(p.front_m), depth: feet(p.depth_m), road: feet(p.road_width_m), facing: p.facing ?? '', description: p.description,
      }} />
    </>
  )
}
