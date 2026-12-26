import 'server-only'
import { cache } from 'react'
import { z } from 'zod'
import { adminDb } from './admin-reads'

const tenant = z.object({
  id: z.uuid(), name: z.string(), slug: z.string(), status: z.enum(['onboarding', 'active', 'suspended']), reason: z.string().nullable(), exempt: z.boolean(), sample: z.boolean(), since: z.string(), host: z.string().nullable(),
  live: z.number(), plots: z.number(), leads: z.number(), team: z.number(), credits: z.number(), paidPaise: z.number(), reports: z.number(), supportUntil: z.string().nullable(),
})
export type AdminTenant = z.infer<typeof tenant>

/** Counts and billing only. The database function decides what is in here. */
export const adminTenants = cache(async (): Promise<AdminTenant[]> => {
  const { data, error } = await (await adminDb()).rpc('admin_tenants')
  if (error) throw new Error(error.message)
  return z.array(tenant).parse(data)
})
