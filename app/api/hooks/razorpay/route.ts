import { createHash } from 'node:crypto'
import { readPaymentEvent } from '@/lib/domain/billing'
import { paymentProvider } from '@/lib/server/payments'
import { sendSoon } from '@/lib/server/sender'
import { serviceClient } from '@/lib/server/supabase'

/** Razorpay tells us about a payment. The database decides what that is worth, once. */
export async function POST(request: Request) {
  const body = await request.text()
  if (!paymentProvider()?.signed(body, request.headers.get('x-razorpay-signature'))) return new Response(null, { status: 401 })
  let json: unknown
  try { json = JSON.parse(body) } catch { json = null }
  const e = readPaymentEvent(json)
  // Signed, but nothing we understand. Asking for it again would not help.
  if (!e) return new Response(null, { status: 200 })
  // The same event always has the same id. Without one, the same words have the same fingerprint.
  const id = request.headers.get('x-razorpay-event-id')?.slice(0, 100) || createHash('sha256').update(body).digest('hex')
  const { data, error } = await serviceClient().rpc('payment_event', { p_event: id, p_kind: e.kind, p_order: e.order as string, p_provider_payment: e.payment as string, p_amount: e.amount as number, p_currency: e.currency as string })
  // Any answer but 200 makes them send it again, which is what we want when the database was not there.
  if (error) { console.error('Payment event not kept', error.message); return new Response(null, { status: 500 }) }
  if (data === 'done') sendSoon()
  return new Response(null, { status: 200 })
}
