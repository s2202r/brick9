import 'server-only'
import { createClient } from '@supabase/supabase-js'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { z } from 'zod'
import { cleanHost } from '@/lib/domain/host'
import { PROPERTY_ROLES } from '@/lib/domain/trades'
import { normalisePhone, type PhoneFormat } from '@/lib/domain/phone'
import type { Database } from './database.types'
import { hostAliases, platformHost, publishableKey, supabaseUrl } from './env'

const siteSchema = z.object({
  tenantId: z.string(),
  slug: z.string(),
  name: z.string(),
  accent: z.string(),
  /** 'photo' means the tenant's own picture; drawings then use the plain backdrop. */
  scenery: z.enum(['hills', 'plains', 'city', 'photo']).transform((s) => (s === 'photo' ? ('plains' as const) : s)),
  logoPath: z.string().nullable(),
  tagline: z.string().default(''),
  /** False hides the name beside the logo, never without one. */
  showName: z.boolean().default(true),
  contactPhone: z.string().nullable(),
  status: z.enum(['onboarding', 'active', 'suspended']),
  kind: z.enum(['preview', 'custom']),
  isSample: z.boolean(),
  /** Null for a business that sells no property, such as a contractor or a designer. */
  sells: z.enum(PROPERTY_ROLES).nullable(),
  reraNumber: z.string().nullable(),
  defaultCity: z.string().nullable(),
  homeTitle: z.string().nullable(),
  headline: z.string().nullable(),
  primaryHost: z.string().nullable(),
  /** Set on an older free address whose dealer has moved. */
  movedTo: z.string().nullable(),
})
export type Site = z.infer<typeof siteSchema>

/** Carries no session, so what it returns can never depend on who is asking. */
export const publicClient = () => createClient<Database>(supabaseUrl(), publishableKey(), { auth: { persistSession: false, autoRefreshToken: false } })

export async function resolveHost(host: string): Promise<Site | null> {
  const { data, error } = await publicClient().rpc('resolve_host', { p_host: host })
  if (error) throw new Error(`resolve_host failed: ${error.message}`)
  return data === null ? null : siteSchema.parse(data)
}

const siteForHost = cache(resolveHost)

/** For pages: the [site] segment is written by proxy.ts, never by the visitor. */
export async function getSite(segment: string): Promise<Site> {
  const host = cleanHost(decodeURIComponent(segment))
  const site = host ? await siteForHost(host) : null
  if (!site) notFound()
  return site
}

export async function requestHost(): Promise<string | null> {
  const host = cleanHost((await headers()).get('host'))
  return host && (hostAliases().get(host) ?? host)
}

/** For server actions: the tenant is read from the request's own hostname, never from form data. */
export async function currentSite(): Promise<Site | null> {
  const host = await requestHost()
  if (!host || host === platformHost()) return null
  return siteForHost(host)
}

export const phoneFormats = cache(async (): Promise<PhoneFormat[]> => {
  const { data, error } = await publicClient().rpc('phone_formats')
  if (error) throw new Error(`phone_formats failed: ${error.message}`)
  return data
})

/** What a person typed, as E.164, or null when it is not a number in any country we serve. */
export async function readPhone(input: string): Promise<string | null> {
  return (await phoneFormats()).map((f) => normalisePhone(input, f)).find((p) => p !== null) ?? null
}
