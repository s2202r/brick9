import 'server-only'
import { z } from 'zod'
import type { QuoteStart } from '@/components/quotes/quote-form'
import type { PriceUnit } from '@/lib/domain/trades'
import { localDate } from '@/lib/domain/time'
import type { Staff } from './access'
import { quoteLines, quoteStages } from './customer-public'
import { timeZoneOf } from './time'

const rupees = (paise: number) => String(paise / 100)

/** What the form starts with: an enquiry, an earlier quotation, or the terms used last time. */
export async function quoteStart({ db, site }: Staff, from: { enquiry?: string; replaces?: string; quote?: string }): Promise<{ start: QuoteStart; offers: { name: string; detail: string; per: PriceUnit; rate: string }[]; today: string } | null> {
  const id = (v?: string) => (z.uuid().safeParse(v).success ? v : undefined)
  const [today, old, enquiry] = [localDate(new Date(), await timeZoneOf(site.tenantId)), id(from.quote ?? from.replaces), id(from.enquiry)]
  const columns = 'id, status, customer_name, phone, title, place, terms, gst_bps, items, stages, valid_until, enquiry_id'
  const [offers, before, asked, last] = await Promise.all([
    db.from('offerings').select('name, detail, price_paise, price_unit').eq('tenant_id', site.tenantId).eq('is_active', true).order('created_at').limit(30),
    old ? db.from('quotes').select(columns).eq('tenant_id', site.tenantId).eq('id', old).is('erased_at', null).maybeSingle() : null,
    enquiry ? db.from('enquiries').select('id, name, phone, job_title, locations(name_en)').eq('tenant_id', site.tenantId).eq('id', enquiry).maybeSingle() : null,
    old ? null : db.from('quotes').select('terms, gst_bps').eq('tenant_id', site.tenantId).is('erased_at', null).order('created_at', { ascending: false }).limit(1).maybeSingle(),
  ])
  const failed = offers.error ?? before?.error ?? asked?.error ?? last?.error
  if (failed) throw new Error(failed.message)
  const q = before?.data
  if (old && !q) return null
  const valid = new Date(Date.parse(today) + 15 * 86_400_000).toISOString().slice(0, 10)
  const start: QuoteStart = q
    ? { quote: from.quote && q.id, replaces: from.replaces && q.id, enquiry: q.enquiry_id ?? undefined, name: q.customer_name, phone: q.phone ?? '', title: q.title, place: q.place, terms: q.terms, gst: q.gst_bps ? String(q.gst_bps / 100) : '', valid: q.valid_until < today || from.replaces ? valid : q.valid_until,
        lines: quoteLines.parse(q.items).map((l) => ({ name: l.name, detail: l.detail, per: l.per, qty: String(l.qty), rate: rupees(l.ratePaise) })), stages: quoteStages.parse(q.stages).map((s) => ({ name: s.name, percent: String(s.bps / 100) })) }
    : { enquiry: asked?.data?.id, name: asked?.data?.name ?? '', phone: asked?.data?.phone ?? '', title: asked?.data?.job_title ?? '', place: asked?.data?.locations?.name_en ?? '', terms: last?.data?.terms ?? '', gst: last?.data?.gst_bps ? String(last.data.gst_bps / 100) : '', valid, lines: [], stages: [] }
  return { start, today, offers: offers.data!.map((o) => ({ name: o.name, detail: o.detail, per: o.price_unit as PriceUnit, rate: o.price_paise === null ? '' : rupees(o.price_paise) })) }
}
