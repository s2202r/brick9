import { z } from 'zod'
import { formatRupees } from '@/lib/domain/money'
import { showDate, showDateTime } from '@/lib/domain/time'
import { showTime } from '@/lib/domain/visits'
import { staffAction } from '@/lib/server/access'
import { getT } from '@/lib/server/lang'
import { timeZoneOf } from '@/lib/server/time'

const held = z.object({
  name: z.string(), phone: z.string(), source: z.string(), since: z.string(), note: z.string(), livesOutsideState: z.boolean().nullable(), messagesStopped: z.string().nullable(), interest: z.string().nullable(),
  visits: z.array(z.object({ date: z.string(), from: z.string(), status: z.string(), plots: z.string().nullable(), agreed: z.string().nullable() })),
  deals: z.array(z.object({ plot: z.string(), pricePaise: z.number(), date: z.string(), status: z.string() })),
  consents: z.array(z.object({ date: z.string(), wording: z.string() })),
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
    `Name: ${b.name}`, `Mobile: ${b.phone}`, `First contact: ${at(b.since)}, source: ${b.source}`, b.interest && `Interested in: ${b.interest}`,
    b.livesOutsideState !== null && `Lives outside the plot's state: ${b.livesOutsideState ? 'yes' : 'no'}`, b.note && `Our note: ${b.note}`, b.messagesStopped && `Asked for no messages on ${at(b.messagesStopped)}`,
    '', 'VISITS', ...(b.visits.length ? b.visits.flatMap((v) => [`${showDate(v.date)}, ${showTime(v.from)}: ${v.plots ?? ''} (${v.status.replaceAll('_', ' ')})`, ...(v.agreed ? [`  Agreed to: ${v.agreed.replaceAll('\n', '\n  ')}`] : [])]) : ['None']),
    '', 'DEALS', ...(b.deals.length ? b.deals.map((d) => `${at(d.date)}: ${d.plot}, ${formatRupees(d.pricePaise)} (${d.status})`) : ['None']),
    '', 'CONSENT GIVEN', ...(b.consents.length ? b.consents.map((c) => `${at(c.date)}: ${c.wording}`) : ['None']), '',
  ].filter((line) => typeof line === 'string').join('\r\n')
  return new Response(`\uFEFF${text}`, { headers: { ...headers, 'Content-Type': 'text/plain; charset=utf-8', 'Content-Disposition': 'attachment; filename="buyer-details.txt"' } })
}
