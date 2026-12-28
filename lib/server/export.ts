import 'server-only'
import { csvFile } from '@/lib/domain/billing'
import type { Staff } from './access'

/** Every table an owner can read, with the column that puts its rows in a fixed order. */
const TABLES = [
  ['plots', 'id'], ['plot_private', 'plot_id'], ['plot_locations', 'plot_id'], ['plot_checks', 'id'], ['plot_videos', 'id'], ['leads', 'id'], ['lead_contacts', 'lead_id'], ['lead_events', 'id'], ['visits', 'id'], ['visit_plots', 'visit_id'], ['visit_slots', 'id'], ['consents', 'id'],
  ['deals', 'id'], ['deal_terms', 'deal_id'], ['deal_receipts', 'id'], ['commissions', 'id'], ['commission_payments', 'id'], ['disputes', 'id'], ['memberships', 'id'], ['privacy_requests', 'id'], ['enquiries', 'id'], ['site_items', 'id'],
  ['care_services', 'id'], ['care_clients', 'id'], ['care_properties', 'id'], ['care_papers', 'id'], ['care_plans', 'id'], ['care_jobs', 'id'], ['care_bills', 'job_id'], ['care_costs', 'id'], ['care_receipts', 'id'], ['care_answers', 'job_id'], ['care_photos', 'id'],
  ['tenant_trades', 'id'], ['offerings', 'id'], ['works', 'id'], ['trade_periods', 'id'], ['quotes', 'id'], ['reviews', 'id'], ['credit_ledger', 'id'], ['listing_periods', 'id'], ['payments', 'id'], ['bank_transfers', 'id'], ['invoices', 'id'], ['tenant_settings', 'tenant_id'], ['audit_log', 'id'],
] as const
const PAGE = 1000
type Row = Record<string, unknown>

async function all(staff: Staff, table: string, order: string): Promise<Row[]> {
  const rows: Row[] = []
  let last: string | null = null
  for (;;) {
    // Tables are named above, never by the caller. The session is the owner's own, so Row Level Security still decides.
    let query = staff.db.from(table as 'leads').select('*').eq('tenant_id', staff.site.tenantId).order(order as 'id').limit(PAGE)
    if (last) query = query.gt(order as 'id', last)
    const { data, error } = await query
    if (error) throw new Error(`Export of ${table} failed: ${error.message}`)
    const page = data as Row[]
    if (page.length < PAGE) return [...rows, ...page]
    // A full page may end in the middle of rows that share a key. Those are left for the next one.
    const cut = page.filter((r) => r[order] !== page.at(-1)![order])
    rows.push(...cut)
    last = String(cut.at(-1)![order])
  }
}

const sheet = (name: string, rows: Row[]) => ({ name: `${name}.csv`, body: Buffer.from(csvFile(Object.keys(rows[0] ?? {}), rows)) })

/** Two easy lists first, then every table as it is, then photos and papers. */
export async function* exportFiles(staff: Staff): AsyncGenerator<{ name: string; body: Buffer }> {
  const kept = new Map<string, Row[]>()
  for (const [table, order] of TABLES) kept.set(table, await all(staff, table, order))
  const by = (table: string, key: string) => new Map(kept.get(table)!.map((r) => [r[key], r]))
  const [phones, points, sellers, team] = [by('lead_contacts', 'lead_id'), by('plot_locations', 'plot_id'), by('plot_private', 'plot_id'), by('memberships', 'id')]
  const places = new Map<unknown, string>()
  const wanted = [...new Set([...kept.get('plots')!.map((p) => p.location_id), ...kept.get('leads')!.map((l) => l.interest_location_id)])].filter((x) => typeof x === 'string')
  for (let i = 0; i < wanted.length; i += 100) {
    const { data, error } = await staff.db.from('locations').select('id, name_en').in('id', wanted.slice(i, i + 100))
    if (error) throw new Error(error.message)
    for (const l of data) places.set(l.id, l.name_en)
  }
  yield sheet('leads', kept.get('leads')!.map((l) => ({ name: l.name, phone: phones.get(l.id)?.phone, area: places.get(l.interest_location_id), stage: l.stage, source: l.source, agent: team.get(l.owner_membership_id)?.display_name, brought_by: team.get(l.brought_by_membership_id)?.display_name, note: l.note, created_at: l.created_at })))
  yield sheet('plots', kept.get('plots')!.map((p) => ({ code: p.code, type: p.property_type, name: p.name, stage: p.stage, bedrooms: p.bedrooms, status: p.status, area: places.get(p.location_id), size_sqm: p.size_sqm, price_rupees: p.price_paise === null ? null : Number(p.price_paise) / 100, seller: sellers.get(p.id)?.seller_name, seller_phone: sellers.get(p.id)?.seller_phone, lat: points.get(p.id)?.lat, lng: points.get(p.id)?.lng, description: p.description })))
  for (const [table, rows] of kept) yield { ...sheet(table, rows), name: `tables/${table}.csv` }

  const codes = new Map(kept.get('plots')!.map((p) => [p.id, String(p.code)]))
  const photos = await all(staff, 'plot_media', 'id')
  const files = [
    ...photos.map((m) => ({ bucket: 'plot-media', path: String(m.path), folder: `photos/${codes.get(m.plot_id)}` })),
    ...kept.get('plot_checks')!.filter((c) => c.document_path).map((c) => ({ bucket: 'plot-documents', path: String(c.document_path), folder: `papers/${codes.get(c.plot_id)}` })),
  ]
  for (const [table, folder] of [['care_photos', 'photos'], ['care_papers', 'papers'], ['care_costs', 'bills']] as const)
    files.push(...kept.get(table)!.filter((c) => c.path).map((c) => ({ bucket: 'care', path: String(c.path), folder: `property-care/${folder}/${String(c.path).split('/')[1]}` })))
  for (const w of kept.get('works')!) files.push(...(w.photos as string[]).map((path) => ({ bucket: 'works', path, folder: `works/${String(w.id)}` })))
  const missing: string[] = []
  for (const f of files) {
    const { data } = await staff.db.storage.from(f.bucket).download(f.path)
    const name = `${f.folder}/${f.path.split('/').at(-1)}`
    if (data) yield { name, body: Buffer.from(await data.arrayBuffer()) }
    else missing.push(name)
  }
  // Never a silent gap.
  if (missing.length > 0) yield { name: 'missing-files.txt', body: Buffer.from(missing.join('\n')) }
}
