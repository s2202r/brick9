import 'server-only'
import { createHmac } from 'node:crypto'
import { cache } from 'react'
import { z } from 'zod'
import { applicableRules, type RuleResult } from '@/lib/domain/rules'
import { kindText, priceText, traits } from '@/lib/domain/property'
import { PROPERTY_TYPES } from '@/lib/domain/types'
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

type Fees = { buyerBps: number; rentBps: number }
/** What the dealer takes: a part of the price from who buys, a part of one month's rent from who rents. */
export const feeLines = (plots: { forRent: boolean }[], fees: Fees, site: Site, t: Translate): string[] => [
  ...(plots.some((p) => !p.forRent) ? [t('buyer.line.brokerage', { percent: bpsToPercent(fees.buyerBps), tenant: site.name })] : []),
  ...(plots.some((p) => p.forRent) ? [t('buyer.line.rentFee', { percent: bpsToPercent(fees.rentBps), tenant: site.name })] : []),
]

/** What the buyer agrees to, apart from the date and time they pick. The same lines are shown and stored. */
export function bookingLines(plots: PlotDetail[], fees: Fees, site: Site, t: Translate): string[] {
  return [
    ...plots.map((p) => t('buyer.line.plot', { code: p.code.toUpperCase(), what: kindText(p, t), size: `${p.size.toLocaleString('en-IN')} ${t.place(p.unit)}`, place: `${t.place(p.area)}, ${t.place(p.city)}`, price: priceText(p, t) })),
    ...feeLines(plots, fees, site, t),
  ]
}

/** Travels with the form, so a price or dealer fee that changed since the page opened is noticed before anything is booked. */
export const sealOf = (tenantId: string, lines: string[]) => createHmac('sha256', secretKey()).update(`terms:${tenantId}\n${lines.join('\n')}`).digest('base64url')

/** Land limits are about land. The inside of a flat, or a whole project's land, is not what the buyer would own. */
export const landSqm = (p: PlotDetail) => (traits(p.type).land ? p.sqm : 0)

/** The rules that matter for this buyer. `inside` is null until they say where they live, and then every notice shows. */
export function rulesFor(plots: PlotDetail[], inside: boolean | null): { state: PlotDetail['state']; plot: PlotDetail; result: RuleResult }[] {
  // Those rules are about buying land.
  return plots.filter((p) => !p.forRent).map((p) => ({
    state: p.state, plot: p,
    result: applicableRules(p.rules, { locationIds: p.rules.map((r) => r.locationId), stateId: p.state.id, buyerStateId: inside ? p.state.id : null, landUse: p.landUse, insideMunicipal: p.insideMunicipal, sqm: landSqm(p), today: p.today }),
  }))
}

const mine = z.object({
  status: z.enum(VISIT_STATUSES), date: z.string(), slot: z.string(), from: z.string(), to: z.string(), mode: z.enum(['on_site', 'video']), mayChange: z.boolean(), agent: z.string().nullable(), buyerBps: z.number(), rentBps: z.number(),
  plots: z.array(z.object({ id: z.string(), code: z.string(), size: z.number(), unit: z.string(), pricePaise: z.number().nullable(), area: z.string(), city: z.string(), type: z.enum(PROPERTY_TYPES).default('plot'), name: z.string().nullable().default(null), bedrooms: z.number().nullable().default(null), forRent: z.boolean().default(false) })),
})
/** One visit, for whoever holds its private link. */
export const myVisit = cache(async (tenantId: string, token: string) => {
  if (!/^[\w-]{20,100}$/.test(token)) return null
  const { data, error } = await serviceClient().rpc('my_visit', { p_tenant: tenantId, p_token: token })
  if (error) throw new Error(error.message)
  return mine.nullable().parse(data)
})
