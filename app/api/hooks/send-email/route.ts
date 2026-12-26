import { z } from 'zod'
import { sendCodeByEmail } from '@/lib/server/integrations'
import { verifyWebhook } from '@/lib/server/webhook'

const payload = z.object({ user: z.object({ email: z.email() }), email_data: z.object({ token: z.string().regex(/^\d{4,10}$/), email_action_type: z.string() }) })

/** Called by Supabase Auth, not by people. */
export async function POST(request: Request) {
  const secret = process.env.SEND_EMAIL_HOOK_SECRET
  const body = await request.text()
  if (!secret || !verifyWebhook(body, request.headers, secret)) return Response.json({ error: { http_code: 401, message: 'Invalid signature' } }, { status: 401 })

  let json: unknown
  try { json = JSON.parse(body) } catch { json = null }
  const parsed = payload.safeParse(json)
  if (!parsed.success) return Response.json({ error: { http_code: 400, message: 'Invalid payload' } }, { status: 400 })

  // Only the two kinds a login makes. Anything else would be an email this app never asks for.
  if (!['signup', 'magiclink', 'email'].includes(parsed.data.email_data.email_action_type)) return Response.json({ error: { http_code: 400, message: 'Not used here' } }, { status: 400 })

  try {
    await sendCodeByEmail(parsed.data.user.email, parsed.data.email_data.token)
  } catch (error) {
    console.error('OTP was not sent', error instanceof Error ? error.message : error)
    return Response.json({ error: { http_code: 502, message: 'Could not send the code' } }, { status: 502 })
  }
  return Response.json({})
}
