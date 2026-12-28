import { fromRow, kindText, priceText } from '@/lib/domain/property'
import { nextDate, type AwayData } from '@/lib/domain/offline'
import { localDate } from '@/lib/domain/time'
import { ROLES } from '@/lib/domain/types'
import { staffAction } from '@/lib/server/access'
import { getT } from '@/lib/server/lang'
import { timeZoneOf } from '@/lib/server/time'

const headers = { 'Cache-Control': 'private, no-store' }

/** Today and tomorrow for this person's phone. Read with their own login, so exact places and phone numbers come only where the database allows them. */
export async function GET() {
  const staff = await staffAction([...ROLES])
  if (!staff) return new Response(null, { status: 401, headers })
  const { db, site, membership } = staff
  const [t, zone] = [await getT(), await timeZoneOf(site.tenantId)]
  const now = new Date()
  const today = localDate(now, zone)
  const [visits, plots, areas, team] = await Promise.all([
    db.from('visits').select('id, visit_date, status, mode, lead_id, agent_membership_id, leads(name), visit_slots(starts_at, ends_at), visit_plots(position, plots(id, code, size_entered, land_units(name_en, name_hi), locations(name_en, name_hi, parent:parent_id(name_en, name_hi))))')
      .eq('tenant_id', site.tenantId).in('visit_date', [today, nextDate(today)]).not('status', 'in', '(completed,cancelled,no_show)').limit(100),
    db.from('plots').select('id, code, property_type, for_rent, name, bedrooms, price_to_paise, price_paise, size_entered, land_units(name_en, name_hi), locations(name_en, name_hi)').eq('tenant_id', site.tenantId).eq('status', 'published').order('created_at', { ascending: false }).limit(100),
    db.from('tenant_locations').select('location_id, sort_order, locations!inner(name_en, name_hi, level, parent:parent_id(name_en, name_hi))').eq('tenant_id', site.tenantId).eq('locations.level', 'area').order('sort_order'),
    db.from('memberships').select('id, display_name').eq('tenant_id', site.tenantId),
  ])
  const failed = visits.error ?? plots.error ?? areas.error ?? team.error
  if (failed) throw new Error(failed.message)
  const [places, phones] = await Promise.all([
    db.from('plot_locations').select('plot_id, lat, lng').eq('tenant_id', site.tenantId).in('plot_id', [...new Set(visits.data!.flatMap((v) => v.visit_plots.map((p) => p.plots!.id)))]),
    db.from('lead_contacts').select('lead_id, phone').eq('tenant_id', site.tenantId).in('lead_id', visits.data!.map((v) => v.lead_id)),
  ])
  if (places.error ?? phones.error) throw new Error((places.error ?? phones.error)!.message)
  const size = (p: { size_entered: number; land_units: Parameters<typeof t.place>[0] }) => `${p.size_entered.toLocaleString('en-IN')} ${t.place(p.land_units)}`
  const data: AwayData = {
    v: 1, member: membership.id, savedAt: now.toISOString(), zone,
    visits: visits.data!.map((v) => ({
      id: v.id, date: v.visit_date, from: v.visit_slots!.starts_at, to: v.visit_slots!.ends_at, status: v.status, mode: v.mode, lead: v.leads!.name,
      phone: phones.data!.find((p) => p.lead_id === v.lead_id)?.phone ?? null,
      agent: v.agent_membership_id && v.agent_membership_id !== membership.id ? (team.data!.find((m) => m.id === v.agent_membership_id)?.display_name ?? null) : null,
      plots: v.visit_plots.toSorted((a, b) => a.position - b.position).map(({ plots: p }) => {
        const at = places.data!.find((x) => x.plot_id === p!.id)
        return { code: p!.code.toUpperCase(), size: size(p!), place: `${t.place(p!.locations)}, ${t.place(p!.locations?.parent)}`, lat: at?.lat ?? null, lng: at?.lng ?? null }
      }),
    })),
    plots: plots.data!.map((p) => ({ id: p.id, code: p.code.toUpperCase(), size: `${kindText(fromRow(p), t)}, ${size(p)}`, place: t.place(p.locations), price: priceText(fromRow(p), t) })),
    areas: areas.data!.map((a) => ({ id: a.location_id, name: `${t.place(a.locations)}, ${t.place(a.locations.parent)}` })),
  }
  return Response.json(data, { headers })
}
