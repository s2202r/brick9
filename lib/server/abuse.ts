'use server'
import { z } from 'zod'
import { REPORT_KINDS } from '@/lib/domain/report-kinds'
import { looksHuman } from './human'
import { allowed, clientAddress } from './limits'
import { dbFail, done, fail, type ActionState } from './result'
import { currentSite, requestHost } from './site'
import { serviceClient } from './supabase'

const report = z.object({ kind: z.enum(REPORT_KINDS), plot: z.string().max(20).default(''), message: z.string().trim().min(3).max(1000), contact: z.string().trim().max(120).default('') })

/** A visitor tells the platform that something about this site is wrong. The dealer is not told. */
export async function reportAbuse(_: ActionState, form: FormData): Promise<ActionState> {
  const [site, host] = [await currentSite(), await requestHost()]
  if (!site || !host) return fail('error.unexpected')
  const input = report.safeParse(Object.fromEntries(form))
  if (!input.success) return fail('error.bad_value')
  if (!(await looksHuman(host, form))) return fail('book.tryAgain')
  if (!(await allowed('report-from', await clientAddress(), 10, 86_400)) || !(await allowed('report-about', site.tenantId, 100, 86_400))) return fail('login.tooMany')
  const { error } = await serviceClient().rpc('report_abuse', { p_tenant: site.tenantId, p_host: host, p_plot: input.data.plot, p_kind: input.data.kind, p_message: input.data.message, p_contact: input.data.contact })
  return error ? dbFail(error) : done()
}
