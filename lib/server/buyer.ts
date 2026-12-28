import 'server-only'
import { cache } from 'react'
import { z } from 'zod'
import { showTime } from '@/lib/domain/visits'
import { kindText, priceText } from '@/lib/domain/property'
import { PROPERTY_TYPES } from '@/lib/domain/types'
import { showDate } from '@/lib/domain/time'
import type { Translate } from '@/lib/i18n'
import { feeLines } from './booking'
import type { Site } from './site'
import { serviceClient } from './supabase'

/** The buyer has no login. Whoever holds the link may read this and nothing else. */
const visitSchema = z.object({
  agent: z.string().nullable(), buyerBps: z.number(), rentBps: z.number().default(0), status: z.string(), date: z.string(), from: z.string(), to: z.string(), mode: z.enum(['on_site', 'video']),
  expired: z.boolean(), confirmed: z.boolean(), seen: z.boolean(),
  plots: z.array(z.object({ id: z.string(), code: z.string(), size: z.number(), unit: z.string(), pricePaise: z.number().nullable(), area: z.string(), city: z.string(), type: z.enum(PROPERTY_TYPES).default('plot'), name: z.string().nullable().default(null), bedrooms: z.number().nullable().default(null), forRent: z.boolean().default(false) })),
})
export type BuyerVisit = z.infer<typeof visitSchema>

export const WORDING_VERSION = '2026-12'

export const buyerVisit = cache(async (tenantId: string, token: string, device: string): Promise<BuyerVisit | null> => {
  if (!/^[\w-]{20,100}$/.test(token)) return null
  const { data, error } = await serviceClient().rpc('buyer_visit', { p_tenant: tenantId, p_token: token, p_device: device })
  if (error) throw new Error(error.message)
  return data === null ? null : visitSchema.parse(data)
})

/** The words the buyer agrees to. The page shows these lines, and the same lines are stored when they tap Confirm. */
export function agreement(v: BuyerVisit, site: Site, t: Translate): { lines: string[]; consent: string } {
  return {
    lines: [
      t('buyer.line.visit', { date: showDate(v.date, t.lang), from: showTime(v.from), to: showTime(v.to), tenant: site.name, agent: v.agent ?? site.name }),
      ...v.plots.map((p) => t('buyer.line.plot', { code: p.code.toUpperCase(), what: kindText(p, t), size: `${p.size.toLocaleString('en-IN')} ${p.unit}`, place: `${p.area}, ${p.city}`, price: priceText(p, t) })),
      ...feeLines(v.plots, v, site, t),
    ],
    consent: t('buyer.consent', { tenant: site.name }),
  }
}
