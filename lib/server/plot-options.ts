import 'server-only'
import type { Staff } from './access'

export type AreaOption = { id: string; name: string; city: string; units: { id: string; name: string; factor: number; isDefault: boolean }[] }

/** The areas this tenant works in, with the land units used there. Areas that are switched off, or sit inside a place that is, are left out. */
export async function areaOptions({ db, site }: Staff): Promise<AreaOption[]> {
  const { data, error } = await db.from('tenant_locations')
    .select('locations!inner(id, name_en, level, is_active, parent:parent_id(id, name_en, is_active, parent:parent_id(is_active, parent:parent_id(is_active))))')
    .eq('tenant_id', site.tenantId).eq('locations.level', 'area').order('sort_order')
  if (error) throw new Error(error.message)
  const usable = data.map((r) => r.locations).filter((l) => l.is_active && l.parent?.is_active && l.parent.parent?.is_active && l.parent.parent.parent?.is_active)

  // Units differ by district, so one lookup per city is enough.
  const cityIds = [...new Set(usable.map((l) => l.parent!.id))]
  const unitsByCity = new Map(await Promise.all(cityIds.map(async (id) => {
    const { data: units, error: unitError } = await db.rpc('units_for_location', { p_location: id })
    if (unitError) throw new Error(unitError.message)
    return [id, units.map((u) => ({ id: u.id, name: u.name_en, factor: u.sqm_factor, isDefault: u.is_default }))] as const
  })))
  return usable.map((l) => ({ id: l.id, name: l.name_en, city: l.parent!.name_en, units: unitsByCity.get(l.parent!.id)! })).filter((a) => a.units.length > 0)
}
