import 'server-only'
import { randomUUID } from 'node:crypto'
import { cookies } from 'next/headers'
import { cookieOptions } from './supabase'

/** A random label for this browser. It only helps an owner notice a buyer link confirmed on the agent's own phone. */
export const readDevice = async () => (await cookies()).get('device')?.value ?? ''

/** Server actions only: pages cannot set cookies. */
export async function markDevice(): Promise<string> {
  const known = await readDevice()
  if (known) return known
  const id = randomUUID()
  ;(await cookies()).set('device', id, { ...cookieOptions, maxAge: 31_536_000 })
  return id
}
