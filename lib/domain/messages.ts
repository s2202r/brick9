import { showDate } from './time'
import { showTime } from './visits'

/** What became of one attempt to send. Only "retry" may ever lead to a second attempt by itself, because only then is it certain that nothing went out. */
export type Outcome = { result: 'accepted'; id: string | null } | { result: 'retry' | 'refused' | 'unsure'; error: string }

/** Failures that happen before the first byte leaves, so the other side cannot have seen anything. */
const NOT_CONNECTED = ['ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN', 'EHOSTUNREACH', 'ENETUNREACH', 'UND_ERR_CONNECT_TIMEOUT']

export function outcomeOfError(error: unknown): Outcome {
  const e = error as { name?: string; code?: string; cause?: { code?: string } }
  const code = e?.cause?.code ?? e?.code ?? e?.name ?? 'unknown'
  return { result: NOT_CONNECTED.includes(code) ? 'retry' : 'unsure', error: code }
}

/** WhatsApp's own "slow down" answers. Each means the message was not taken. */
const SLOW_DOWN = [4, 80007, 130429, 131048, 131056]

export function outcomeOfWhatsApp(status: number, id: string | undefined, code: number | undefined): Outcome {
  if (status >= 200 && status < 300) return id ? { result: 'accepted', id } : { result: 'unsure', error: 'no_id' }
  const error = String(code ?? `http_${status}`)
  if (status >= 500) return { result: 'unsure', error }
  // An expired key is ours to fix; the message is still wanted.
  if (status === 429 || status === 401 || code === 190 || (code !== undefined && SLOW_DOWN.includes(code))) return { result: 'retry', error }
  return { result: 'refused', error }
}

export function outcomeOfPush(status: number): Outcome {
  if (status >= 200 && status < 300) return { result: 'accepted', id: null }
  return { result: status === 429 ? 'retry' : status >= 500 ? 'unsure' : 'refused', error: `http_${status}` }
}

/** WhatsApp refuses values with line breaks, tabs, long runs of spaces, or nothing in them. */
export const templateValue = (text: string) => text.replace(/\s+/g, ' ').trim().slice(0, 300) || '-'

export const BUYER_MESSAGES = ['visit_confirm', 'visit_booked', 'visit_reminder', 'visit_cancelled'] as const
export type BuyerMessage = (typeof BUYER_MESSAGES)[number]

/** The five values of every template, in order: buyer, dealer, date, time, and a link (or the dealer's phone once there is nothing left to open). */
export function templateValues(m: { lead: string; tenant: string; date: string; from: string; to: string }, last: string, lang: string): string[] {
  return [m.lead, m.tenant, showDate(m.date, lang), `${showTime(m.from)} - ${showTime(m.to)}`, last].map(templateValue)
}

const STOP = ['stop', 'unsubscribe', 'band karo', 'band karein', 'band kare', 'बंद', 'बंद करो', 'बंद करें', 'रोको', 'थांबवा', 'બંધ', 'બંધ કરો', 'ਬੰਦ', 'ਬੰਦ ਕਰੋ']
const START = ['start', 'shuru', 'shuru karein', 'शुरू', 'शुरू करें', 'सुरू', 'શરૂ', 'ਸ਼ੁਰੂ']

/** Only a message that is nothing but the word counts, so "don't stop by today" is not a wish. */
export function buyerWish(text: string): 'stop' | 'start' | 'other' {
  const said = text.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\s]/gu, '').replace(/\s+/g, ' ').trim()
  return STOP.includes(said) ? 'stop' : START.includes(said) ? 'start' : 'other'
}

const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /(^|\.)push\.apple\.com$/, /(^|\.)notify\.windows\.com$/]

/** The address comes from a phone, so the server only ever calls known push services. */
export function isPushAddress(address: string, testHost: string | null = null): boolean {
  if (!URL.canParse(address)) return false
  const url = new URL(address)
  if (testHost && url.host === testHost) return true
  return url.protocol === 'https:' && url.port === '' && !url.username && PUSH_HOSTS.some((h) => h.test(url.hostname))
}

/** Where a piece of news leads. */
export function newsLink(kind: string, lead: string | null, visit: string | null): string {
  if (kind.startsWith('privacy_')) return '/app/privacy-requests'
  if (kind.startsWith('care_')) return '/app/care'
  if (kind.startsWith('quote_')) return '/app/quotes'
  if (kind === 'review_new') return '/app/reviews'
  if (kind === 'enquiry') return '/app/enquiries'
  if (kind === 'message_problem') return '/app/settings/messages'
  if (kind.startsWith('listing_')) return '/app/plots'
  if (kind.startsWith('trade_')) return '/app/services'
  if (kind === 'test') return '/app/notifications'
  if (kind === 'credits_added' || kind.startsWith('transfer_')) return '/app/settings/credits'
  if (kind === 'commission_paid') return '/app/commission'
  if (visit && ['visit_soon', 'visit_confirmed', 'message_problem_mine', 'website_booking_mine', 'buyer_moved'].includes(kind)) return `/app/visits/${visit}`
  return lead ? `/app/leads/${lead}` : '/app'
}
