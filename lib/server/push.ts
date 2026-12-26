import 'server-only'
import { generateRequestDetails } from 'web-push'
import { isPushAddress, outcomeOfError, outcomeOfPush, type Outcome } from '@/lib/domain/messages'
import { webPush } from './env'

type Phone = { endpoint: string; p256dh: string; auth: string }

/** One attempt to show a notification on a staff phone. "gone" means the phone no longer wants any. */
export async function pushTo(phone: Phone, news: { title: string; body: string; tag: string; url: string }): Promise<Outcome & { gone?: boolean }> {
  const env = webPush()
  if (!env) return { result: 'retry', error: 'not_set_up' }
  if (!isPushAddress(phone.endpoint, env.testHost)) return { result: 'refused', error: 'bad_address', gone: true }
  let request
  try {
    // The text is encrypted for this one phone; the push service cannot read it.
    request = generateRequestDetails({ endpoint: phone.endpoint, keys: { p256dh: phone.p256dh, auth: phone.auth } }, JSON.stringify(news), {
      TTL: 6 * 3600, urgency: 'high', contentEncoding: 'aes128gcm', vapidDetails: { subject: env.contact, publicKey: env.publicKey, privateKey: env.privateKey },
    })
  } catch {
    return { result: 'refused', error: 'bad_key', gone: true }
  }
  try {
    const headers = Object.fromEntries(Object.entries(request.headers).filter(([k]) => k !== 'Content-Length').map(([k, v]) => [k, String(v)]))
    const r = await fetch(request.endpoint, { method: 'POST', headers, body: new Uint8Array(request.body!), cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(10_000) })
    return { ...outcomeOfPush(r.status), gone: r.status === 404 || r.status === 410 }
  } catch (error) {
    return outcomeOfError(error)
  }
}
