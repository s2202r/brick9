import { z } from 'zod'
import { formatRupees } from '@/lib/domain/money'
import { showDate, showDateTime } from '@/lib/domain/time'
import { showTime } from '@/lib/domain/visits'
import { staffAction } from '@/lib/server/access'
import { getT } from '@/lib/server/lang'
import { timeZoneOf } from '@/lib/server/time'

const list = <T extends z.ZodType>(shape: T) => z.array(shape).nullish().transform((x) => x ?? [])
/** Somebody who only wrote on the website has no lead, so every part may be missing. */
const held = z.object({
  name: z.string().optional(), phone: z.string(), source: z.string().optional(), since: z.string().optional(), note: z.string().optional(), livesOutsideState: z.boolean().nullish(), messagesStopped: z.string().nullish(), interest: z.string().nullish(),
  visits: list(z.object({ date: z.string(), from: z.string(), status: z.string(), plots: z.string().nullable(), agreed: z.string().nullable() })),
  deals: list(z.object({ plot: z.string(), pricePaise: z.number(), date: z.string(), status: z.string() })),
  consents: list(z.object({ date: z.string(), wording: z.string() })),
  sentFromWebsite: list(z.object({ kind: z.string(), name: z.string(), propertyType: z.string().nullable(), area: z.string().nullable(), amountPaise: z.number().nullable(), job: z.string(), message: z.string(), agreed: z.string(), date: z.string() })),
  propertyCare: list(z.object({ name: z.string(), property: z.string(), propertyType: z.string(), details: z.string(), agreed: z.string(), papers: z.array(z.string()), visitsAndWork: z.array(z.object({ name: z.string(), status: z.string(), date: z.string(), report: z.string() })) })),
  quotations: list(z.object({ number: z.number(), name: z.string(), work: z.string(), place: z.string(), totalPaise: z.number(), status: z.string(), agreed: z.string(), date: z.string() })),
  review: z.object({ stars: z.number(), text: z.string(), shownName: z.string(), agreed: z.string(), date: z.string() }).nullish(),
})

/** Everything held about one buyer as plain text, which every phone opens and WhatsApp can carry. In English, like the records themselves. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const staff = await staffAction(['owner'])
  const id = z.uuid().safeParse((await params).id)
  const headers = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' }
  if (!staff || !id.success) return new Response(null, { status: 404, headers })
  const { data, error } = await staff.db.rpc('export_buyer', { p_tenant: staff.site.tenantId, p_request: id.data })
  if (error) return new Response(null, { status: 404, headers })
  if (data === null) return new Response((await getT())('requests.nothingHeld'), { headers: { ...headers, 'Content-Type': 'text/plain; charset=utf-8' } })
  const b = held.parse(data)
  const zone = await timeZoneOf(staff.site.tenantId)
  const at = (iso: string) => showDateTime(iso, zone)
  const text = [
    `Details held by ${staff.site.name}`, `Made on ${at(new Date().toISOString())}`, '',
    b.name && `Name: ${b.name}`, `Mobile: ${b.phone}`, b.since && `First contact: ${at(b.since)}, source: ${b.source}`, b.interest && `Interested in: ${b.interest}`,
    typeof b.livesOutsideState === 'boolean' && `Lives outside the plot's state: ${b.livesOutsideState ? 'yes' : 'no'}`, b.note && `Our note: ${b.note}`, b.messagesStopped && `Asked for no messages on ${at(b.messagesStopped)}`,
    '', 'VISITS', ...(b.visits.length ? b.visits.flatMap((v) => [`${showDate(v.date)}, ${showTime(v.from)}: ${v.plots ?? ''} (${v.status.replaceAll('_', ' ')})`, ...(v.agreed ? [`  Agreed to: ${v.agreed.replaceAll('\n', '\n  ')}`] : [])]) : ['None']),
    '', 'DEALS', ...(b.deals.length ? b.deals.map((d) => `${at(d.date)}: ${d.plot}, ${formatRupees(d.pricePaise)} (${d.status})`) : ['None']),
    '', 'CONSENT GIVEN', ...(b.consents.length ? b.consents.map((c) => `${at(c.date)}: ${c.wording}`) : ['None']),
    '', 'SENT FROM THE WEBSITE', ...(b.sentFromWebsite.length ? b.sentFromWebsite.map((e) => [`${at(e.date)}: ${e.kind}`, e.name, e.propertyType, e.area, e.amountPaise && formatRupees(e.amountPaise), e.job, e.message, `Agreed to: ${e.agreed}`].filter(Boolean).join('; ')) : ['None']),
    '', 'PROPERTY CARE', ...(b.propertyCare.length ? b.propertyCare.flatMap((p) => [[p.name, p.property, p.propertyType, p.details, p.papers.length > 0 && `Papers: ${p.papers.join(', ')}`, p.agreed && `Agreed to: ${p.agreed}`].filter(Boolean).join('; '), ...p.visitsAndWork.map((j) => `  ${at(j.date)}: ${j.name} (${j.status})${j.report && `: ${j.report}`}`)]) : ['None']),
    '', 'QUOTATIONS', ...(b.quotations.length ? b.quotations.map((q) => [`${at(q.date)}: No. ${q.number}`, q.name, q.work, q.place, formatRupees(q.totalPaise), q.status, q.agreed && `Agreed to: ${q.agreed}`].filter(Boolean).join('; ')) : ['None']),
    '', 'REVIEW', b.review ? `${at(b.review.date)}: ${b.review.stars} of 5, shown as ${b.review.shownName}. ${b.review.text}` : 'None', '',
  ].filter((line) => typeof line === 'string').join('\r\n')
  return new Response(`\uFEFF${text}`, { headers: { ...headers, 'Content-Type': 'text/plain; charset=utf-8', 'Content-Disposition': 'attachment; filename="buyer-details.txt"' } })
}
