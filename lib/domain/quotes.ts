import type { PriceUnit } from './trades'

export const QUOTE_STEPS = ['draft', 'sent', 'accepted', 'declined', 'withdrawn', 'done'] as const
export type QuoteStep = (typeof QUOTE_STEPS)[number]
export const MAX_QUOTE_LINES = 60
export const MAX_QUOTE_STAGES = 10

export type QuoteLine = { name: string; detail: string; per: PriceUnit; qty: number; ratePaise: number; amountPaise: number }
export type QuoteStage = { name: string; bps: number; amountPaise: number }

/** Quantity has at most two decimals, so whole hundredths keep the sum exact. */
export const linePaise = (qty: number, ratePaise: number): number => Number((BigInt(Math.round(qty * 100)) * BigInt(ratePaise) * 2n + 100n) / 200n)

/** What the office sees while typing. The database works the same sum out again and that one counts. */
export function quoteTotal(lines: { qty: number; ratePaise: number }[], gstBps: number) {
  const subtotal = lines.reduce((n, l) => n + linePaise(l.qty, l.ratePaise), 0)
  const gst = Math.round((subtotal * gstBps) / 10_000)
  return { subtotal, gst, total: subtotal + gst }
}

export type Rating = { n: number; stars: number }
export const STARS = [1, 2, 3, 4, 5] as const
