import { z } from 'zod'
import { sendCodeByPhone } from '@/lib/server/integrations'
import { verifyWebhook } from '@/lib/server/webhook'

const payload = z.object({ user: z.object({ phone: z.string().min(8) }), sms: z.object({ otp: z.string().min(4) }) })

/** Called by Supabase Auth, not by people. */
export async function POST(request: Request) {
  const secret = process.env.SEND_SMS_HOOK_SECRET
  const body = await request.text()
  if (!secret || !verifyWebhook(body, request.headers, secret)) return Response.json({ error: { http_code: 401, message: 'Invalid signature' } }, { status: 401 })

  let json: unknown
  try { json = JSON.parse(body) } catch { json = null }
  const parsed = payload.safeParse(json)
  if (!parsed.success) return Response.json({ error: { http_code: 400, message: 'Invalid payload' } }, { status: 400 })

  try {
    const phone = parsed.data.user.phone
    await sendCodeByPhone(phone.startsWith('+') ? phone : `+${phone}`, parsed.data.sms.otp)
  } catch (error) {
    console.error('OTP was not sent', error instanceof Error ? error.message : error)
    return Response.json({ error: { http_code: 502, message: 'Could not send the code' } }, { status: 502 })
  }
  return Response.json({})
}
