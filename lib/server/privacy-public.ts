'use server'
import { z } from 'zod'
import { looksHuman } from './human'
import { allowed, clientAddress } from './limits'
import { dbFail, done, fail, type ActionState } from './result'
import { sendSoon } from './sender'
import { currentSite, readPhone, requestHost } from './site'
import { serviceClient } from './supabase'

const request = z.object({ kind: z.enum(['copy', 'correct', 'erase', 'stop']), name: z.string().trim().max(80), phone: z.string().max(30), message: z.string().trim().max(500).default('') })

/** Anyone may ask. The answer is the same whether or not the number is known, and nothing changes until the owner has called it back. */
export async function askPrivacy(_: ActionState, form: FormData): Promise<ActionState> {
  const [site, host] = [await currentSite(), await requestHost()]
  if (!site || !host) return fail('error.unexpected')
  const input = request.safeParse(Object.fromEntries(form))
  if (!input.success) return fail('error.bad_value')
  const phone = await readPhone(input.data.phone)
  if (!phone) return fail('error.bad_phone')
  if (!(await looksHuman(host, form))) return fail('book.tryAgain')
  const [byPhone, byAddress] = await Promise.all([allowed('ask', `${site.tenantId}:${phone}`, 5, 86_400), allowed('ask-from', await clientAddress(), 20, 3600)])
  if (!byPhone || !byAddress) return fail('login.tooMany')
  const { error } = await serviceClient().rpc('ask_privacy', { p_tenant: site.tenantId, p_host: host, p_kind: input.data.kind, p_name: input.data.name, p_phone: phone, p_message: input.data.message })
  if (error) return dbFail(error)
  sendSoon()
  return done()
}
