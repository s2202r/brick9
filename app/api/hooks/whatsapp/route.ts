import { z } from 'zod'
import { buyerWish } from '@/lib/domain/messages'
import { whatsappApp } from '@/lib/server/integrations'
import { serviceClient } from '@/lib/server/supabase'
import { sameSecret, verifyMeta } from '@/lib/server/webhook'

/** WhatsApp asks this once, when the address is entered in its settings. */
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams
  const ok = q.get('hub.mode') === 'subscribe' && sameSecret(q.get('hub.verify_token'), (await whatsappApp())?.verifyToken ?? null)
  return new Response(ok ? q.get('hub.challenge') : null, { status: ok ? 200 : 403, headers: { 'Content-Type': 'text/plain' } })
}

const status = z.object({ id: z.string(), status: z.string(), biz_opaque_callback_data: z.string().optional(), errors: z.array(z.object({ code: z.number() })).optional() })
const message = z.object({ from: z.string().optional(), text: z.object({ body: z.string() }).optional(), button: z.object({ text: z.string() }).optional() })
const value = z.object({ metadata: z.object({ phone_number_id: z.string() }), statuses: z.array(status).default([]), messages: z.array(message).default([]) })
const payload = z.object({ entry: z.array(z.object({ changes: z.array(z.object({ value: z.unknown() })) })) })

export async function POST(request: Request) {
  const env = await whatsappApp()
  const body = await request.text()
  if (!env || !verifyMeta(body, request.headers.get('x-hub-signature-256'), env.appSecret)) return new Response(null, { status: 401 })
  let json: unknown
  try { json = JSON.parse(body) } catch { json = null }
  const changes = payload.safeParse(json).data?.entry.flatMap((e) => e.changes) ?? []
  const db = serviceClient()
  const must = ({ error }: { error: { message: string } | null }) => { if (error) throw new Error(error.message) }
  // On an error WhatsApp calls again. Every step here can be repeated safely.
  for (const change of changes) {
    // Other kinds of news about the account are none of our business.
    const v = value.safeParse(change.value).data
    if (!v) continue
    const p_from_id = v.metadata.phone_number_id
    for (const s of v.statuses) {
      const ours = z.uuid().safeParse(s.biz_opaque_callback_data).data ?? null
      must(await db.rpc('message_status', { p_from_id, p_message: ours as string, p_provider_id: s.id, p_status: s.status, p_error: (s.errors?.[0] ? String(s.errors[0].code) : null) as string }))
    }
    for (const m of v.messages) if (m.from && /^\d{8,15}$/.test(m.from)) must(await db.rpc('buyer_wrote', { p_from_id, p_phone: `+${m.from}`, p_wish: buyerWish(m.text?.body ?? m.button?.text ?? '') }))
  }
  return new Response(null, { status: 200 })
}
