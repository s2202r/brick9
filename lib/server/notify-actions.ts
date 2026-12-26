'use server'
import { z } from 'zod'
import { isPushAddress } from '@/lib/domain/messages'
import { ROLES } from '@/lib/domain/types'
import { staffAction } from './access'
import { webPush } from './env'
import { currentLang } from './lang'
import { allowed } from './limits'
import { sendSoon } from './sender'

const subscription = z.object({ endpoint: z.string().max(1000), keys: z.object({ p256dh: z.string().regex(/^[\w-]{40,200}=*$/), auth: z.string().regex(/^[\w-]{10,100}=*$/) }) })

export async function savePush(input: unknown): Promise<boolean> {
  const staff = await staffAction([...ROLES])
  const s = subscription.safeParse(input)
  if (!staff || !s.success || !isPushAddress(s.data.endpoint, webPush()?.testHost)) return false
  const { error } = await staff.db.rpc('save_push', { p_tenant: staff.site.tenantId, p_endpoint: s.data.endpoint, p_p256dh: s.data.keys.p256dh, p_auth: s.data.keys.auth, p_lang: await currentLang() })
  return !error
}

/** One notification on this person's own phones, sent like all others. */
export async function testPush(): Promise<boolean> {
  const staff = await staffAction([...ROLES])
  if (!staff || !(await allowed('push-test', staff.userId, 10, 3600))) return false
  const { error } = await staff.db.rpc('test_push', { p_tenant: staff.site.tenantId })
  if (!error) sendSoon()
  return !error
}

export async function dropPush(endpoint: string): Promise<boolean> {
  const staff = await staffAction([...ROLES])
  const address = z.string().max(1000).safeParse(endpoint)
  if (!staff || !address.success) return false
  const { error } = await staff.db.rpc('drop_push', { p_tenant: staff.site.tenantId, p_endpoint: address.data })
  return !error
}
