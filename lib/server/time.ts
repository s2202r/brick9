import 'server-only'
import { cache } from 'react'
import { sessionClient } from './supabase'

export const timeZoneOf = cache(async (tenantId: string): Promise<string> => {
  const { data, error } = await (await sessionClient()).rpc('tenant_time_zone', { p_tenant: tenantId })
  if (error) throw new Error(error.message)
  return data
})
