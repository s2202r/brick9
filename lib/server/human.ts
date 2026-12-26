import 'server-only'
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { goodProof } from '@/lib/domain/proof'
import { secretKey } from './env'
import { allowed } from './limits'

/* Bot protection that works on any number of tenant domains, with no outside service and nothing to register:
   a signed ticket tied to one hostname, a small proof of work, a hidden field, and rate limits. */
const MIN_MS = 2_000
const MAX_MS = 2 * 3_600_000
const sign = (text: string) => createHmac('sha256', secretKey()).update(`ticket:${text}`).digest('base64url').slice(0, 32)

export function makeTicket(host: string, now = Date.now()): string {
  const body = `${now.toString(36)}.${randomBytes(9).toString('base64url')}`
  return `${body}.${sign(`${host}.${body}`)}`
}

export function checkTicket(host: string, ticket: string, proof: string, now = Date.now()): boolean {
  const [time, nonce, mac] = ticket.split('.')
  if (!time || !nonce || !mac || ticket.length > 100 || !/^\d{1,9}$/.test(proof)) return false
  const wanted = Buffer.from(sign(`${host}.${time}.${nonce}`))
  const given = Buffer.from(mac)
  if (wanted.length !== given.length || !timingSafeEqual(wanted, given)) return false
  const age = now - parseInt(time, 36)
  return age >= MIN_MS && age <= MAX_MS && goodProof(createHash('sha256').update(`${ticket}.${proof}`).digest())
}

export async function looksHuman(host: string, form: FormData): Promise<boolean> {
  const ticket = String(form.get('ticket') ?? '')
  // People cannot see "website"; form-filling scripts fill it.
  return form.get('website') === '' && checkTicket(host, ticket, String(form.get('proof') ?? '')) && (await allowed('ticket', ticket, 8, 86_400))
}
