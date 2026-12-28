import 'server-only'
import { cache } from 'react'
import { z } from 'zod'
import { QUOTE_STEPS } from '@/lib/domain/quotes'
import { PRICE_UNITS } from '@/lib/domain/trades'
import { isToken } from './care-public'
import { serviceClient } from './supabase'

export const quoteLines = z.array(z.object({ name: z.string(), detail: z.string(), per: z.enum(PRICE_UNITS), qty: z.number(), ratePaise: z.number(), amountPaise: z.number() }))
export const quoteStages = z.array(z.object({ name: z.string(), bps: z.number(), amountPaise: z.number() }))
const quote = z.object({ number: z.number(), status: z.enum(QUOTE_STEPS), expired: z.boolean(), name: z.string(), title: z.string(), place: z.string(), items: quoteLines, stages: quoteStages, terms: z.string(), gstBps: z.number(),
  subtotalPaise: z.number(), gstPaise: z.number(), totalPaise: z.number(), validUntil: z.string(), sent: z.string(), answered: z.string().nullable(), zone: z.string(), reviewed: z.boolean() })

/** One customer's quotation. The token in the address is their key; without the right one there is nothing. */
export const customerQuote = cache(async (tenant: string, token: string) => {
  if (!isToken(token)) return null
  const { data, error } = await serviceClient().rpc('quote_page', { p_tenant: tenant, p_token: token })
  if (error) throw new Error(error.message)
  return quote.nullable().parse(data)
})

const review = z.object({ name: z.string(), review: z.object({ stars: z.number(), body: z.string(), name: z.string(), reply: z.string(), hidden: z.boolean(), reason: z.string() }).nullable() })
/** What the holder of a key may say about the business, and what they said before. */
export const customerReview = cache(async (tenant: string, token: string) => {
  if (!isToken(token)) return null
  const { data, error } = await serviceClient().rpc('review_page', { p_tenant: tenant, p_token: token })
  if (error) throw new Error(error.message)
  return review.nullable().parse(data)
})
