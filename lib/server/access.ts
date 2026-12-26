import 'server-only'
import { redirect } from 'next/navigation'
import { cache } from 'react'
import type { Role } from '@/lib/domain/types'
import { currentSite, type Site } from './site'
import { sessionClient } from './supabase'

export const currentUserId = cache(async (): Promise<string | null> => {
  const db = await sessionClient()
  const { data } = await db.auth.getClaims()
  return data?.claims.sub ?? null
})

const membershipIn = cache(async (tenantId: string) => {
  const userId = await currentUserId()
  if (!userId) return null
  const db = await sessionClient()
  const { data, error } = await db.from('memberships').select('id, role, display_name').eq('tenant_id', tenantId).eq('user_id', userId).eq('status', 'active').maybeSingle()
  if (error) throw new Error(error.message)
  return data
})

export type Staff = { site: Site; db: Awaited<ReturnType<typeof sessionClient>>; membership: { id: string; role: Role; display_name: string }; userId: string }

/** For pages. Sends people who are not logged in to the login screen; returns null when their role is not enough. */
export async function staffPage(site: Site, roles?: Role[]): Promise<Staff | null> {
  if (!(await currentUserId())) redirect('/app/login')
  const membership = await membershipIn(site.tenantId)
  if (!membership || (roles && !roles.includes(membership.role))) return null
  return { site, db: await sessionClient(), membership, userId: (await currentUserId())! }
}

/** For server actions. Never trust the page that showed the form: check again. */
export async function staffAction(roles: Role[]): Promise<Staff | null> {
  const site = await currentSite()
  if (!site) return null
  const membership = await membershipIn(site.tenantId)
  if (!membership || !roles.includes(membership.role)) return null
  return { site, db: await sessionClient(), membership, userId: (await currentUserId())! }
}

/** Platform admin session, or null. Works for pages and actions. */
export const platformAdmin = cache(async () => {
  const userId = await currentUserId()
  if (!userId) return null
  const db = await sessionClient()
  const { data, error } = await db.from('platform_admins').select('user_id').eq('user_id', userId).maybeSingle()
  if (error) throw new Error(error.message)
  return data ? { db, userId } : null
})
