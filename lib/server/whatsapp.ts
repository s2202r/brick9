import 'server-only'
import { z } from 'zod'
import { outcomeOfError, outcomeOfWhatsApp, type Outcome } from '@/lib/domain/messages'
import { whatsappApp } from './integrations'

/** What the app needs from whoever carries messages to buyers. */
export interface BuyerMessenger {
  /** Makes one attempt. Never throws and never tries again by itself. */
  send(message: { id: string; from: string; to: string; template: string; lang: string; values: string[] }): Promise<Outcome>
}

const answer = z.object({ messages: z.array(z.object({ id: z.string() })).optional(), error: z.object({ code: z.number() }).optional() })

/** WhatsApp Cloud API. */
export async function messenger(): Promise<BuyerMessenger | null> {
  const env = await whatsappApp()
  if (!env) return null
  return {
    async send({ id, from, to, template, lang, values }) {
      const spoken = lang === 'hi-Latn' ? 'hi' : lang
      try {
        const r = await fetch(`${env.url}/${from}/messages`, {
          method: 'POST', cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(15_000),
          headers: { Authorization: `Bearer ${env.token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messaging_product: 'whatsapp', recipient_type: 'individual', to: to.replace('+', ''), type: 'template',
            template: { name: template, language: { code: env.langs.includes(spoken) ? spoken : env.langs[0] }, components: [{ type: 'body', parameters: values.map((text) => ({ type: 'text', text })) }] },
            // Comes back with every delivery report, so a report can settle a message whose first answer was lost.
            biz_opaque_callback_data: id,
          }),
        })
        const body = answer.safeParse(await r.json().catch(() => null)).data
        return outcomeOfWhatsApp(r.status, body?.messages?.[0]?.id, body?.error?.code)
      } catch (error) {
        return outcomeOfError(error)
      }
    },
  }
}
