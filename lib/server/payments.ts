import 'server-only'
import { createHmac } from 'node:crypto'
import { z } from 'zod'
import { razorpay } from './env'
import { sameSecret } from './webhook'

/** What the app needs from whoever takes the money. Another company means another implementation of this. */
export interface PaymentProvider {
  /** The key the browser may know, for opening the payment screen. */
  publicKey: string
  testMode: boolean
  createOrder(ref: string, paise: number): Promise<string>
  /** Checks that a message about a payment really comes from them. Only such a message ever adds credits. */
  signed(body: string, signature: string | null): boolean
}

/** Razorpay. Fields, limits and the signature follow its published Node package, 2.9.9. */
export function paymentProvider(): PaymentProvider | null {
  const env = razorpay()
  if (!env) return null
  return {
    publicKey: env.keyId,
    testMode: env.testMode,
    async createOrder(ref, paise) {
      const response = await fetch(`${env.url}/v1/orders`, {
        method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(10_000),
        headers: { Authorization: `Basic ${Buffer.from(`${env.keyId}:${env.keySecret}`).toString('base64')}`, 'Content-Type': 'application/json' },
        // Nothing about the business or the person: our own payment number is enough to find both.
        body: JSON.stringify({ amount: paise, currency: 'INR', receipt: ref, payment: { capture: 'automatic', capture_options: { automatic_expiry_period: 12, manual_expiry_period: 7200, refund_speed: 'optimum' } } }),
      })
      if (!response.ok) throw new Error(`Payment provider: creating an order answered ${response.status}`)
      const order = z.object({ id: z.string().min(1).max(60), amount: z.number() }).parse(await response.json())
      if (order.amount !== paise) throw new Error('Payment provider: the order has another amount')
      return order.id
    },
    signed: (body, signature) => sameSecret(signature, createHmac('sha256', env.webhookSecret).update(body).digest('hex')),
  }
}
