'use server'
import { createHash, randomBytes } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { showDate } from '@/lib/domain/time'
import { showTime } from '@/lib/domain/visits'
import { isLang } from '@/lib/i18n'
import { staffAction } from './access'
import { bookingLines, sealOf } from './booking'
import { WORDING_VERSION } from './buyer'
import { markDevice } from './device'
import { looksHuman } from './human'
import { getT, translatorIn } from './lang'
import { allowed, clientAddress } from './limits'
import { livePlots, livePlot, openSlots } from './public'
import { dbFail, done, fail, type ActionState } from './result'
import { rememberLang, sendSoon } from './sender'
import { currentSite, readPhone, requestHost } from './site'
import { serviceClient } from './supabase'

const booking = z.object({
  plots: z.array(z.uuid()).min(1).max(3), date: z.iso.date(), slot: z.uuid(), mode: z.enum(['on_site', 'video']),
  name: z.string().trim().min(2).max(80), phone: z.string().max(30), lives: z.enum(['yes', 'no']).optional(), seal: z.string(),
})

export async function bookVisit(_: ActionState, form: FormData): Promise<ActionState> {
  const [site, host] = [await currentSite(), await requestHost()]
  if (!site || !host) return fail('error.unexpected')
  if (site.kind !== 'custom') return fail('error.booking_closed')
  if (form.get('agree') !== 'on') return fail('buyer.tickFirst')
  const input = booking.safeParse({ ...Object.fromEntries(form), plots: form.getAll('plots') })
  if (!input.success) return fail(input.error.issues.some((i) => i.path[0] === 'slot') ? 'book.pickTime' : 'error.bad_value')
  const v = input.data
  const phone = await readPhone(v.phone)
  if (!phone) return fail('error.bad_phone')
  if (!(await looksHuman(host, form))) return fail('book.tryAgain')
  // Many phones share one address on Indian mobile networks, so that limit is loose and the one for a number is tight.
  const [byPhone, byAddress] = await Promise.all([allowed('book', `${site.tenantId}:${phone}`, 6, 86_400), allowed('book-from', await clientAddress(), 40, 3600)])
  if (!byPhone || !byAddress) return fail('login.tooMany')

  const shown = form.get('lang')
  const t = isLang(shown) ? translatorIn(shown) : await getT()
  const [all, times] = await Promise.all([livePlots(site.tenantId), openSlots(site.tenantId)])
  const details = await Promise.all(v.plots.map((id) => { const p = all.find((x) => x.id === id); return p ? livePlot(site.tenantId, p.code) : null }))
  const plots = details.filter((p) => p !== null)
  if (plots.length !== v.plots.length) return fail('error.plot_not_available')
  const lines = bookingLines(plots, times.buyerBps, site, t)
  if (sealOf(site.tenantId, lines) !== v.seal) return fail('book.termsChanged')
  const slot = times.slots.find((s) => s.id === v.slot && s.date === v.date)
  if (!slot) return fail('error.slot_not_available')

  const token = randomBytes(24).toString('base64url')
  const { error } = await serviceClient().rpc('book_visit', {
    p_tenant: site.tenantId, p_host: host, p_phone: phone, p_name: v.name, p_date: v.date, p_slot: v.slot, p_mode: v.mode, p_plots: v.plots,
    // Null means "did not say", which the generated type cannot express.
    p_outside_state: (v.lives === undefined ? null : v.lives === 'no') as boolean,
    p_token_hash: createHash('sha256').update(token).digest('hex'), p_wording_version: WORDING_VERSION,
    p_shown_text: [t('book.line', { date: showDate(slot.date, t.lang), from: showTime(slot.from), to: showTime(slot.to), tenant: site.name }), ...lines].join('\n'),
    p_consent: t('buyer.consent', { tenant: site.name }), p_device: await markDevice(), p_staff_session: (await staffAction(['owner', 'manager', 'agent'])) !== null,
  })
  if (error) return dbFail(error)
  await rememberLang(site.tenantId, token, t.lang)
  return done(undefined, { token, date: v.date })
}

const held = (form: FormData) => z.string().regex(/^[\w-]{20,100}$/).safeParse(form.get('token')).data

export async function moveMyVisit(_: ActionState, form: FormData): Promise<ActionState> {
  const [site, token] = [await currentSite(), held(form)]
  const when = z.object({ date: z.iso.date(), slot: z.uuid() }).safeParse(Object.fromEntries(form))
  if (!site || !token) return fail('buyer.invalid')
  if (!when.success) return fail('book.pickTime')
  if (!(await allowed('move', token, 6, 86_400))) return fail('login.tooMany')
  const { error } = await serviceClient().rpc('buyer_reschedule', { p_tenant: site.tenantId, p_token: token, p_date: when.data.date, p_slot: when.data.slot })
  if (error) return dbFail(error)
  await rememberLang(site.tenantId, token, (await getT()).lang)
  revalidatePath('/my-visit/[token]', 'page')
  return done('book.moved')
}

export async function cancelMyVisit(_: ActionState, form: FormData): Promise<ActionState> {
  const [site, token] = [await currentSite(), held(form)]
  if (!site || !token) return fail('buyer.invalid')
  const { error } = await serviceClient().rpc('buyer_cancel', { p_tenant: site.tenantId, p_token: token })
  if (error) return dbFail(error)
  sendSoon()
  revalidatePath('/my-visit/[token]', 'page')
  return done('book.cancelled')
}
