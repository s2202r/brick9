import 'server-only'
import { createHash, randomBytes } from 'node:crypto'
import { after } from 'next/server'
import { z } from 'zod'
import { BUYER_MESSAGES, newsLink, templateValues, type Outcome } from '@/lib/domain/messages'
import { DEFAULT_LANG, isLang, translator, type Lang } from '@/lib/i18n'
import { originOf, webPush } from './env'
import { isMessageKey, messagesIn } from './lang'
import { pushTo } from './push'
import { serviceClient } from './supabase'
import { messenger, type BuyerMessenger } from './whatsapp'

const lang = z.string().transform((l) => (isLang(l) ? l : DEFAULT_LANG))
const shared = { id: z.uuid(), tenant: z.string(), host: z.string().nullable(), lead: z.string().nullable(), leadId: z.uuid().nullable(), visitId: z.uuid().nullable(), lang }
const waiting = z.discriminatedUnion('channel', [
  z.object({ ...shared, channel: z.literal('whatsapp'), kind: z.enum(BUYER_MESSAGES), lead: z.string(), date: z.string(), from: z.string(), to: z.string(), phone: z.string().nullable(), tenantPhone: z.string().nullable(), from_id: z.string() }),
  z.object({ ...shared, channel: z.literal('push'), kind: z.string(), subscription: z.uuid(), endpoint: z.string(), p256dh: z.string(), auth: z.string(), tag: z.string(), actor: z.string().nullable() }),
])
type Waiting = z.infer<typeof waiting>

async function attempt(m: Waiting, buyers: BuyerMessenger | null): Promise<Outcome> {
  if (m.channel === 'push') {
    const t = translator(messagesIn(m.lang), m.lang)
    const key = `alert.${m.kind}`
    const result = await pushTo(m, { title: m.tenant, body: isMessageKey(key) ? t(key, { lead: m.lead ?? '', name: m.actor ?? '' }) : m.tenant, tag: m.tag, url: newsLink(m.kind, m.leadId, m.visitId) })
    if (result.gone) await serviceClient().rpc('forget_push', { p_subscription: m.subscription })
    return result
  }
  if (!m.phone || !m.host) return { result: 'refused', error: 'no_address' }
  let last = m.tenantPhone ?? originOf(m.host)
  if (m.kind !== 'visit_cancelled') {
    // Made here and forgotten here: the database keeps only its hash, and older links go on working.
    const token = randomBytes(24).toString('base64url')
    const { data, error } = await serviceClient().rpc('message_link', { p_message: m.id, p_token_hash: createHash('sha256').update(token).digest('hex') })
    if (error || !data) return { result: 'retry', error: 'no_link' }
    last = `${originOf(m.host)}/${m.kind === 'visit_confirm' ? 'v' : 'my-visit'}/${token}`
  }
  if (!buyers) return { result: 'retry', error: 'no_provider' }
  return buyers.send({ id: m.id, from: m.from_id, to: m.phone, template: m.kind, lang: m.lang, values: templateValues(m, last, m.lang) })
}

/** Sends what is due. Any number of these may run at once: the database gives each message to one of them only. */
export async function sendDue(maxMs = 40_000): Promise<number> {
  const buyers = await messenger()
  const channels = [...(buyers ? ['whatsapp'] : []), ...(webPush() ? ['push'] : [])]
  const until = Date.now() + maxMs
  let done = 0
  // Small batches, so that a killed process leaves few messages in doubt.
  while (channels.length > 0 && Date.now() < until) {
    const { data, error } = await serviceClient().rpc('claim_messages', { p_channels: channels, p_limit: 10 })
    if (error) throw new Error(error.message)
    const batch = z.array(z.looseObject({ id: z.uuid(), channel: z.string(), kind: z.string() })).parse(data)
    if (batch.length === 0) break
    await Promise.all(batch.map(async (m) => {
      // One damaged row must not hold up the others.
      const row = waiting.safeParse(m)
      const o: Outcome = row.success ? await attempt(row.data, buyers) : { result: 'refused', error: 'bad_row' }
      const { error: lost } = await serviceClient().rpc('finish_message', { p_message: m.id, p_outcome: o.result, p_provider_id: (o.result === 'accepted' ? o.id : null) as string, p_error: (o.result === 'accepted' ? null : o.error) as string })
      // The row stays "sending" and becomes "unsure" by itself. It is not sent again.
      if (lost) console.error('Could not note a sent message', lost.message)
      if (o.result !== 'accepted') console.error('Message not sent', m.channel, m.kind, o.result, o.error)
    }))
    done += batch.length
  }
  return done
}

/** Later messages to this buyer are written in the language they last used here. Messages this visit has caused go out right after. */
export async function rememberLang(tenantId: string, token: string, language: Lang): Promise<void> {
  const { error } = await serviceClient().rpc('remember_lang', { p_tenant: tenantId, p_token: token, p_lang: language })
  if (error) console.error('Language not kept', error.message)
  sendSoon()
}

/** Sends once this request has been answered. If it never gets to it, the job that runs every minute does. */
export const sendSoon = () => after(() => sendDue(20_000).catch((error) => console.error('Sender failed', error)))
