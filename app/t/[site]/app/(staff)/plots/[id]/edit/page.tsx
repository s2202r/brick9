import { notFound } from 'next/navigation'
import { z } from 'zod'
import { PageTitle, PermissionDenied } from '@/components/ui/states'
import { round } from '@/lib/domain/area'
import { sqft } from '@/lib/domain/search'
import { getT, pageTitle } from '@/lib/server/lang'
import { staffPage } from '@/lib/server/access'
import { areaOptions, projectOptions } from '@/lib/server/plot-options'
import { getSite } from '@/lib/server/site'
import { PlotForm } from '../../new/plot-form'

export const generateMetadata = pageTitle('plots.edit')

const feet = (m: number | null) => (m === null ? '' : String(round(m / 0.3048, 1)))

export default async function EditPlot({ params }: { params: Promise<{ site: string; id: string }> }) {
  const t = await getT()
  const { site: segment, id } = await params
  const site = await getSite(segment)
  const staff = await staffPage(site)
  if (!staff) return <PermissionDenied />
  if (!z.uuid().safeParse(id).success) notFound()
  const [{ data: p, error }, options, projects] = await Promise.all([
    staff.db.from('plots').select('*, land_units(name_en, name_hi, sqm_factor), locations(name_en, name_hi, parent:parent_id(name_en, name_hi))').eq('tenant_id', site.tenantId).eq('id', id).maybeSingle(),
    areaOptions(staff),
    projectOptions(staff),
  ])
  if (error) throw new Error(error.message)
  if (!p || p.status === 'sold') notFound()
  if (staff.membership.role === 'agent' && (p.status !== 'draft' || p.created_by !== staff.userId)) return <PermissionDenied />
  const { data: parent } = p.project_id && !projects.some((x) => x.id === p.project_id) ? await staff.db.from('plots').select('id, name, location_id').eq('tenant_id', site.tenantId).eq('id', p.project_id).maybeSingle() : { data: null }
  const text = (v: string | number | null) => (v === null ? '' : String(v))
  // The plot's own area may have been switched off since. It still has to show.
  const areas = options.some((a) => a.id === p.location_id) ? options
    : [...options, { id: p.location_id, name: t.place(p.locations), city: t.place(p.locations!.parent), units: [{ id: p.size_unit_id, name: t.place(p.land_units), factor: p.land_units!.sqm_factor, isDefault: true }] }]
  return (
    <>
      <PageTitle title={`${t('plots.edit')}: ${p.code.toUpperCase()}`} />
      <PlotForm areas={areas} projects={parent ? [...projects, { id: parent.id, name: parent.name ?? '', area: parent.location_id }] : projects} start={{
        id: p.id, landLocked: p.status !== 'draft', area: p.location_id, unit: p.size_unit_id, size: String(p.size_entered), rate: p.rate_paise === null ? '' : String(p.rate_paise / 100),
        type: p.property_type, offer: p.for_rent ? 'rent' : 'sale', deposit: p.deposit_paise === null ? '' : String(p.deposit_paise / 100), maintenance: p.maintenance_paise === null ? '' : String(p.maintenance_paise / 100), minMonths: text(p.min_months), price: p.asking_paise === null ? '' : String(p.asking_paise / 100), priceTo: p.price_to_paise === null ? '' : String(p.price_to_paise / 100),
        bedrooms: text(p.bedrooms), bathrooms: text(p.bathrooms), floorNo: text(p.floor_no), floors: text(p.floors), parking: text(p.parking), furnishing: text(p.furnishing), built: p.built_sqm === null ? '' : String(sqft(p.built_sqm)),
        name: text(p.name), developer: text(p.developer), stage: text(p.stage), unitTypes: p.unit_types, unitCount: text(p.unit_count), launchOn: text(p.launch_on), possessionOn: text(p.possession_on), project: text(p.project_id),
        front: feet(p.front_m), depth: feet(p.depth_m), road: feet(p.road_width_m), facing: p.facing ?? '', description: p.description,
      }} />
    </>
  )
}
