import 'server-only'
import { createHmac, timingSafeEqual } from 'node:crypto'

const TOLERANCE_SECONDS = 300

/** Checks a Standard Webhooks signature, which Supabase Auth hooks use. */
export function verifyWebhook(body: string, headers: Headers, secret: string, now = Date.now()): boolean {
  const id = headers.get('webhook-id')
  const timestamp = headers.get('webhook-timestamp')
  const signatures = headers.get('webhook-signature')
  if (!id || !timestamp || !signatures || !/^\d+$/.test(timestamp)) return false
  if (Math.abs(now / 1000 - Number(timestamp)) > TOLERANCE_SECONDS) return false
  // Several secrets may be active during a rotation, separated by "|".
  return secret.split('|').some((s) => {
    const key = Buffer.from(s.replace(/^v1,whsec_/, ''), 'base64')
    if (key.length < 16) return false
    const expected = createHmac('sha256', key).update(`${id}.${timestamp}.${body}`).digest()
    return signatures.split(' ').some((part) => {
      const given = Buffer.from(part.replace(/^v1,/, ''), 'base64')
      return given.length === expected.length && timingSafeEqual(given, expected)
    })
  })
}

/** Compares two secrets without telling, by the time it takes, how much of them matches. */
export function sameSecret(given: string | null | undefined, wanted: string | null): boolean {
  if (!given || !wanted) return false
  const hash = (text: string) => createHmac('sha256', 'compare').update(text).digest()
  return timingSafeEqual(hash(given), hash(wanted))
}

/** "sha256=<hex>" over the raw body, as Meta signs its webhooks. */
export const verifyMeta = (body: string, header: string | null, appSecret: string) =>
  sameSecret(header, `sha256=${createHmac('sha256', appSecret).update(body).digest('hex')}`)
