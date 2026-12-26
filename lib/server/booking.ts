import 'server-only'
import { createHmac } from 'node:crypto'
import { cache } from 'react'
import { z } from 'zod'
import { applicableRules, type RuleResult } from '@/lib/domain/rules'
import { formatPriceShort } from '@/lib/domain/money'
import { bpsToPercent, VISIT_STATUSES } from '@/lib/domain/visits'
import type { Translate } from '@/lib/i18n'
import { secretKey } from './env'
import { livePlot, type PlotDetail } from './public'
import type { Site } from './site'
import { serviceClient } from './supabase'

/** The plots in "?plots=p-101,p-102" that are still for sale on this site. */
export async function chosenPlots(tenantId: string, text: string | undefined): Promise<PlotDetail[]> {
  const codes = [...new Set((text ?? '').toLowerCase().split(','))].filter((c) => /^p-\d{1,9}$/.test(c)).slice(0, 3)
  return (await Promise.all(codes.map((c) => livePlot(tenantId, c)))).filter((p) => p !== null)
}

const words = (t: Translate) => ({ lakh: t('unit.lakh'), crore: t('unit.crore') })

/** What the buyer agrees to, apart from the date and time they pick. The same lines are shown and stored. */
export function bookingLines(plots: PlotDetail[], buyerBps: number, site: Site, t: Translate): string[] {
  return [
    ...plots.map((p) => t('buyer.line.plot', { code: p.code.toUpperCase(), size: `${p.size.toLocaleString('en-IN')} ${t.place(p.unit)}`, place: `${t.place(p.area)}, ${t.place(p.city)}`, price: formatPriceShort(p.pricePaise, words(t)) })),
    t('buyer.line.brokerage', { percent: bpsToPercent(buyerBps), tenant: site.name }),
  ]
}

/** Travels with the form, so a price or brokerage that changed since the page opened is noticed before anything is booked. */
export const sealOf = (tenantId: string, lines: string[]) => createHmac('sha256', secretKey()).update(`terms:${tenantId}\n${lines.join('\n')}`).digest('base64url')

/** The rules that matter for this buyer. `inside` is null until they say where they live, and then every notice shows. */
export function rulesFor(plots: PlotDetail[], inside: boolean | null): { state: PlotDetail['state']; plot: PlotDetail; result: RuleResult }[] {
  return plots.map((p) => ({
    state: p.state, plot: p,
    result: applicableRules(p.rules, { locationIds: p.rules.map((r) => r.locationId), stateId: p.state.id, buyerStateId: inside ? p.state.id : null, landUse: p.landUse, insideMunicipal: p.insideMunicipal, sqm: p.sqm, today: p.today }),
  }))
}

const mine = z.object({
  status: z.enum(VISIT_STATUSES), date: z.string(), slot: z.string(), from: z.string(), to: z.string(), mode: z.enum(['on_site', 'video']), mayChange: z.boolean(), agent: z.string().nullable(), buyerBps: z.number(),
  plots: z.array(z.object({ id: z.string(), code: z.string(), size: z.number(), unit: z.string(), pricePaise: z.number(), area: z.string(), city: z.string() })),
})
/** One visit, for whoever holds its private link. */
export const myVisit = cache(async (tenantId: string, token: string) => {
  if (!/^[\w-]{20,100}$/.test(token)) return null
  const { data, error } = await serviceClient().rpc('my_visit', { p_tenant: tenantId, p_token: token })
  if (error) throw new Error(error.message)
  return mine.nullable().parse(data)
})
