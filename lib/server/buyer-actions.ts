'use server'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { isLang } from '@/lib/i18n'
import { staffAction } from './access'
import { agreement, buyerVisit, WORDING_VERSION } from './buyer'
import { markDevice } from './device'
import { getT, translatorIn } from './lang'
import { dbFail, done, fail, type ActionState } from './result'
import { rememberLang, sendSoon } from './sender'
import { currentSite } from './site'
import { serviceClient } from './supabase'

const tokenOf = (form: FormData) => z.string().regex(/^[\w-]{20,100}$/).safeParse(form.get('token')).data

export async function confirmVisit(_: ActionState, form: FormData): Promise<ActionState> {
  const site = await currentSite()
  const token = tokenOf(form)
  if (!site || !token) return fail('buyer.invalid')
  if (form.get('agree') !== 'on') return fail('buyer.tickFirst')
  const device = await markDevice()
  const visit = await buyerVisit(site.tenantId, token, device)
  if (!visit) return fail('buyer.invalid')
  // Stored in the language the page was shown in.
  const shown = form.get('lang')
  const t = isLang(shown) ? translatorIn(shown) : await getT()
  const { lines, consent } = agreement(visit, site, t)
  const { data, error } = await serviceClient().rpc('buyer_confirm', {
    p_tenant: site.tenantId, p_token: token, p_shown_text: lines.join('\n'), p_wording_version: WORDING_VERSION, p_consent: consent, p_device: device,
    p_staff_session: (await staffAction(['owner', 'manager', 'agent'])) !== null,
  })
  if (error) return dbFail(error)
  await rememberLang(site.tenantId, token, t.lang)
  revalidatePath('/', 'layout')
  return data === 'confirmed' ? done() : fail(data === 'expired' ? 'buyer.expired' : data === 'seen' ? 'buyer.seenDone' : 'buyer.invalid', { tenant: site.name })
}

export async function seenBefore(_: ActionState, form: FormData): Promise<ActionState> {
  const site = await currentSite()
  const token = tokenOf(form)
  const plots = z.array(z.uuid()).min(1).max(3).safeParse(form.getAll('plots'))
  if (!site || !token) return fail('buyer.invalid')
  if (!plots.success) return fail('buyer.choosePlot')
  const { data, error } = await serviceClient().rpc('buyer_seen_before', { p_tenant: site.tenantId, p_token: token, p_plots: plots.data })
  if (error) return dbFail(error)
  sendSoon()
  revalidatePath('/', 'layout')
  return data === 'seen' ? done() : fail(data === 'expired' ? 'buyer.expired' : 'buyer.invalid')
}
