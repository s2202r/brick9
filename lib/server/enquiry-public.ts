'use server'
import { z } from 'zod'
import { ENQUIRIES } from '@/lib/domain/pages'
import { PROPERTY_TYPES } from '@/lib/domain/types'
import { isLang } from '@/lib/i18n'
import { looksHuman } from './human'
import { getT, translatorIn } from './lang'
import { allowed, clientAddress } from './limits'
import { dbFail, done, fail, type ActionState } from './result'
import { sendSoon } from './sender'
import { currentSite, readPhone, requestHost } from './site'
import { serviceClient } from './supabase'

const none = z.literal('').transform(() => null)
const enquiry = z.object({
  kind: z.enum(ENQUIRIES), name: z.string().trim().min(2).max(80), phone: z.string().max(30), message: z.string().trim().max(1000).default(''),
  type: z.union([none, z.enum(PROPERTY_TYPES)]).default(null), area: z.union([none, z.uuid()]).default(null), job: z.uuid().nullable().default(null),
  lakh: z.union([none, z.coerce.number().min(0.1).max(100_000)]).default(null),
  offer: z.enum(['sale', 'rent']).default('sale'), rent: z.union([none, z.coerce.number().min(100).max(100_000_000)]).default(null),
})

/** A visitor's need, property or job request. It goes to the dealer's office and nowhere else. */
export async function sendEnquiry(_: ActionState, form: FormData): Promise<ActionState> {
  const [site, host] = [await currentSite(), await requestHost()]
  if (!site || !host) return fail('error.unexpected')
  if (form.get('agree') !== 'on') return fail('buyer.tickFirst')
  const input = enquiry.safeParse(Object.fromEntries(form))
  if (!input.success) return fail('error.bad_value')
  const v = input.data
  const phone = await readPhone(v.phone)
  if (!phone) return fail('error.bad_phone')
  if (!(await looksHuman(host, form))) return fail('book.tryAgain')
  const [byPhone, byAddress] = await Promise.all([allowed('enquiry', `${site.tenantId}:${phone}`, 5, 86_400), allowed('enquiry-from', await clientAddress(), 20, 3600)])
  if (!byPhone || !byAddress) return fail('login.tooMany')
  const shown = form.get('lang')
  const t = isLang(shown) ? translatorIn(shown) : await getT()
  // Null means "not said", which the generated types cannot express.
  const { error } = await serviceClient().rpc('send_enquiry', {
    p_tenant: site.tenantId, p_host: host, p_kind: v.kind, p_name: v.name, p_phone: phone, p_type: v.type as string, p_area: v.area as string,
    p_rent: v.offer === 'rent', p_amount: (v.offer === 'rent' ? v.rent && Math.round(v.rent * 100) : v.lakh && Math.round(v.lakh * 10_000_000)) as number, p_job: v.job as string, p_message: v.message, p_consent: t('enq.consent', { tenant: site.name }),
  })
  if (error) return dbFail(error)
  sendSoon()
  return done()
}
