import { jobSecret } from '@/lib/server/env'
import { sendDue } from '@/lib/server/sender'
import { sameSecret } from '@/lib/server/webhook'

export const maxDuration = 60

/** Called every minute by our own database while messages are waiting. Calling it twice, or at the same time, sends nothing twice. */
export async function POST(request: Request) {
  if (!sameSecret(request.headers.get('authorization')?.replace(/^Bearer /, ''), jobSecret())) return new Response(null, { status: 401 })
  return Response.json({ handled: await sendDue() })
}
