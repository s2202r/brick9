import { z } from 'zod'
import { SelectField } from '@/components/forms/field'
import { Button } from '@/components/ui/button'
import { EmptyState, PageTitle, PermissionDenied } from '@/components/ui/states'
import { SOURCES } from '@/lib/domain/leads'
import { formatPriceShort } from '@/lib/domain/money'
import type { MessageKey } from '@/lib/i18n'
import { staffPage } from '@/lib/server/access'
import { getT, pageTitle } from '@/lib/server/lang'
import { getSite } from '@/lib/server/site'

export const generateMetadata = pageTitle('nav.reports')

const PERIODS = [7, 30, 90, 365] as const
const n = z.number()
const schema = z.object({
  leads: n, leadsVisited: n, leadsBought: n, sources: z.record(z.string(), n), visits: z.record(z.string(), n), live: n, deals: n, soldPaise: n, rented: n.default(0), receivedPaise: n.nullable(),
  areas: z.array(z.object({ id: z.string(), name_en: z.string(), name_hi: z.string().nullable(), city_id: z.string(), city_en: z.string(), city_hi: z.string().nullable(), leads: n, visits: n, deals: n, live: n })),
  agents: z.array(z.object({ id: z.string(), name: z.string(), leads: n, visits: n, no_shows: n })),
})

/** One kind of thing counted, so one colour. Every bar carries its number, which makes this a table as well as a chart. */
function Bars({ rows }: { rows: [string, number][] }) {
  const most = Math.max(1, ...rows.map((r) => r[1]))
  return (
    <dl className="space-y-3">
      {rows.map(([label, count]) => (
        <div key={label}>
          <div className="tnum flex justify-between gap-4 leading-snug"><dt>{label}</dt><dd className="font-bold">{count.toLocaleString('en-IN')}</dd></div>
          <div className="mt-1 h-3" aria-hidden><div className="h-full rounded-r-[4px] bg-accent-text" style={{ width: `${(count / most) * 100}%`, minWidth: count > 0 ? 4 : 0 }} /></div>
        </div>
      ))}
    </dl>
  )
}

export default async function Reports({ params, searchParams }: { params: Promise<{ site: string }>; searchParams: Promise<{ days?: string; place?: string }> }) {
  const t = await getT()
  const site = await getSite((await params).site)
  const staff = await staffPage(site, ['owner', 'manager'])
  if (!staff) return <PermissionDenied />
  const q = await searchParams
  const days = PERIODS.find((p) => String(p) === q.days) ?? 30
  const { data: places, error: placeError } = await staff.db.from('tenant_locations').select('location_id, locations!inner(id, name_en, name_hi, level, parent:parent_id(id, name_en, name_hi))').eq('tenant_id', site.tenantId).order('sort_order')
  if (placeError) throw new Error(placeError.message)
  const areas = places.map((p) => p.locations).filter((l) => l.level === 'area' && l.parent)
  const cities = [...new Map(areas.map((a) => [a.parent!.id, a.parent!])).values()]
  const place = [...areas, ...cities].find((l) => l.id === q.place)?.id
  const { data, error } = await staff.db.rpc('report', { p_tenant: site.tenantId, p_days: days, ...(place && { p_place: place }) })
  if (error) throw new Error(error.message)
  const r = schema.parse(data)
  const words = { lakh: t('unit.lakh'), crore: t('unit.crore') }
  const percent = (part: number) => (r.leads === 0 ? '' : ` (${Math.round((part / r.leads) * 100)}%)`)
  const visitRows = (['confirmed', 'completed', 'no_show', 'cancelled'] as const).map((s): [string, number] => [t(`visit.${s}`), r.visits[s] ?? 0])
  const planned = Object.values(r.visits).reduce((a, b) => a + b, 0)
  const nothing = r.leads + planned + r.deals === 0
  const tile = (label: string, value: string | number) => <div key={label} className="stat p-4 lg:p-5"><dt className="leading-tight text-ink-soft">{label}</dt><dd className="tnum wide mt-2 text-3xl leading-none font-extrabold">{value}</dd></div>

  return (
    <>
      <PageTitle wide title={t('nav.reports')} help={t('reports.help')} />
      <form className="mb-6 grid grid-cols-2 items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
        <SelectField label={t('reports.period')} name="days" defaultValue={days}>{PERIODS.map((p) => <option key={p} value={p}>{t('reports.days', { n: p })}</option>)}</SelectField>
        <SelectField label={t('reports.place')} name="place" defaultValue={place ?? ''}>
          <option value="">{t('reports.everywhere')}</option>
          {cities.map((c) => <optgroup key={c.id} label={t.place(c)}><option value={c.id}>{t('reports.wholeCity', { city: t.place(c) })}</option>{areas.filter((a) => a.parent!.id === c.id).map((a) => <option key={a.id} value={a.id}>{t.place(a)}</option>)}</optgroup>)}
        </SelectField>
        <Button type="submit" className="col-span-2 sm:col-span-1">{t('reports.show')}</Button>
      </form>

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {tile(t('reports.newLeads'), r.leads)}{tile(t('reports.visitsDone'), r.visits.completed ?? 0)}{tile(t('nav.deals'), r.deals)}{tile(t('reports.live'), r.live)}
        {r.soldPaise > 0 && tile(t('reports.sold'), formatPriceShort(r.soldPaise, words))}{r.rented > 0 && tile(t('reports.rented'), r.rented)}
        {r.receivedPaise !== null && r.receivedPaise > 0 && tile(t('reports.received'), formatPriceShort(r.receivedPaise, words))}
      </dl>

      {nothing ? <div className="mt-6"><EmptyState title={t('reports.empty')} help={t('reports.emptyHelp')} /></div> : (
        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          {r.leads > 0 && (
            <section className="card rounded-xl p-5 lg:p-6">
              <h2 className="text-xl font-bold">{t('reports.path')}</h2>
              <p className="mb-4 text-ink-soft">{t('reports.pathHelp')}</p>
              <Bars rows={[[t('reports.newLeads'), r.leads], [t('reports.sawPlot') + percent(r.leadsVisited), r.leadsVisited], [t('reports.bought') + percent(r.leadsBought), r.leadsBought]]} />
            </section>
          )}
          {r.leads > 0 && <section className="card rounded-xl p-5 lg:p-6"><h2 className="mb-4 text-xl font-bold">{t('reports.sources')}</h2><Bars rows={[...SOURCES, 'website', 'agent'].filter((s, i, all) => all.indexOf(s) === i && r.sources[s]).map((s): [string, number] => [t(`source.${s}` as MessageKey), r.sources[s]!]).toSorted((a, b) => b[1] - a[1])} /></section>}
          {planned > 0 && <section className="card rounded-xl p-5 lg:p-6"><h2 className="mb-4 text-xl font-bold">{t('reports.visits')}</h2><Bars rows={visitRows} /></section>}
        </div>
      )}

      {r.areas.length > 0 && (
        <section className="mt-9">
          <h2 className="text-xl font-bold">{t('reports.byArea')}</h2>
          <div role="region" tabIndex={0} aria-label={t('reports.byArea')} className="mt-3 card overflow-x-auto">
            <table className="tnum w-full text-right">
              <thead className="text-ink-soft"><tr className="border-b border-line"><th scope="col" className="p-3 text-left font-medium">{t('reports.area')}</th>{(['reports.live', 'nav.leads', 'nav.visits', 'nav.deals'] as const).map((k) => <th key={k} scope="col" className="p-3 font-medium">{t(k)}</th>)}</tr></thead>
              <tbody>{r.areas.map((a) => <tr key={a.id} className="border-b border-line last:border-0"><th scope="row" className="p-3 text-left leading-snug font-semibold">{t.place(a)}<span className="block font-normal text-ink-soft">{t.place({ name_en: a.city_en, name_hi: a.city_hi })}</span></th>{[a.live, a.leads, a.visits, a.deals].map((v, i) => <td key={i} className="p-3">{v}</td>)}</tr>)}</tbody>
            </table>
          </div>
        </section>
      )}
      {r.agents.length > 0 && (
        <section className="mt-9">
          <h2 className="text-xl font-bold">{t('reports.byAgent')}</h2>
          <div role="region" tabIndex={0} aria-label={t('reports.byAgent')} className="mt-3 card overflow-x-auto">
            <table className="tnum w-full text-right">
              <thead className="text-ink-soft"><tr className="border-b border-line"><th scope="col" className="p-3 text-left font-medium">{t('role.agent')}</th>{(['nav.leads', 'reports.visitsDone', 'visit.no_show'] as const).map((k) => <th key={k} scope="col" className="p-3 font-medium">{t(k)}</th>)}</tr></thead>
              <tbody>{r.agents.map((a) => <tr key={a.id} className="border-b border-line last:border-0"><th scope="row" className="p-3 text-left font-semibold">{a.name}</th>{[a.leads, a.visits, a.no_shows].map((v, i) => <td key={i} className="p-3">{v}</td>)}</tr>)}</tbody>
            </table>
          </div>
        </section>
      )}
    </>
  )
}
