import 'server-only'
import { cache } from 'react'
import { z } from 'zod'
import { DEALER_CHECKS } from '@/lib/domain/directory'
import { PROPERTY_ROLES } from '@/lib/domain/trades'
import { adminDb } from './admin-reads'

const tenant = z.object({
  id: z.uuid(), name: z.string(), slug: z.string(), status: z.enum(['onboarding', 'active', 'suspended']), reason: z.string().nullable(), exempt: z.boolean(), sample: z.boolean(), role: z.enum(PROPERTY_ROLES).nullable(), trades: z.array(z.string()), since: z.string(), host: z.string().nullable(),
  live: z.number(), plots: z.number(), leads: z.number(), team: z.number(), credits: z.number(), care: z.number(), paidPaise: z.number(), reports: z.number(), supportUntil: z.string().nullable(),
})
export type AdminTenant = z.infer<typeof tenant>

/** Counts and billing only. The database function decides what is in here. */
export const adminTenants = cache(async (): Promise<AdminTenant[]> => {
  const { data, error } = await (await adminDb()).rpc('admin_tenants')
  if (error) throw new Error(error.message)
  return z.array(tenant).parse(data)
})

const verification = z.object({ checks: z.array(z.enum(DEALER_CHECKS)), on: z.string().nullable(), listed: z.boolean(), legalName: z.string(), address: z.string(), rera: z.array(z.object({ number: z.string(), state: z.string(), until: z.string().nullable() })) })
/** What the admin compares with a dealer's papers. All of it is on the dealer's own website too. */
export async function adminVerification(tenant: string) {
  const { data, error } = await (await adminDb()).rpc('admin_verification', { p_tenant: tenant })
  if (error) throw new Error(error.message)
  return verification.parse(data)
}
