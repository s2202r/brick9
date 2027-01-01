import 'server-only'
import { createHmac } from 'node:crypto'
import { headers } from 'next/headers'
import { secretKey } from './env'
import { serviceClient } from './supabase'

/** Limit keys are hashed, so the table never holds a phone number or address. */
export async function allowed(kind: string, value: string, limit: number, seconds: number): Promise<boolean> {
  const key = `${kind}:${createHmac('sha256', secretKey()).update(value).digest('hex').slice(0, 32)}`
  const { data, error } = await serviceClient().rpc('take_rate_limit', { p_key: key, p_limit: limit, p_seconds: seconds })
  if (error) throw new Error(error.message)
  return data
}

/** Vercel and our Caddy both write x-forwarded-for themselves. Caddy passes x-real-ip on as the visitor sent it, so that one is not believed. */
export async function clientAddress(): Promise<string> {
  const h = await headers()
  return h.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
}
