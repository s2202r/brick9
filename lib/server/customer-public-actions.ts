'use server'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { billRupees } from '@/lib/domain/credit-total'
import { currentUserId } from './access'
import { isToken } from './care-public'
import { getT } from './lang'
import { allowed, clientAddress } from './limits'
import { dbFail, done, fail, type ActionState } from './result'
import { sendSoon } from './sender'
import { currentSite } from './site'
import { serviceClient } from './supabase'

const key = z.string().refine(isToken)

/** The customer's yes or no. The words and the total they agreed to are kept with it. */
export async function answerQuote(_: ActionState, form: FormData): Promise<ActionState> {
  const [site, t, input] = [await currentSite(), await getT(), z.object({ token: key, total: z.coerce.number().int().min(1), yes: z.enum(['yes', 'no']) }).safeParse(Object.fromEntries(form))]
  if (!site || !input.success) return fail('error.not_allowed')
  const { token, total, yes } = input.data
  if (yes === 'yes' && form.get('agree') !== 'on') return fail('buyer.tickFirst')
  if (!(await allowed('care-answer', await clientAddress(), 60, 3600))) return fail('login.tooMany')
  const { error } = await serviceClient().rpc('answer_quote', { p_tenant: site.tenantId, p_token: token, p_yes: yes === 'yes', p_total: total, p_text: yes === 'yes' ? t('myquote.agree', { tenant: site.name, total: billRupees(total) }) : '', p_user: (await currentUserId()) as string })
  if (error) return dbFail(error)
  revalidatePath('/', 'layout')
  sendSoon()
  return done('mycare.thanks')
}

/** Writes, changes or takes back the one review a customer has. */
export async function saveReview(_: ActionState, form: FormData): Promise<ActionState> {
  const [site, t] = [await currentSite(), await getT()]
  const remove = form.get('remove') === 'yes'
  const input = z.object({ token: key, stars: z.coerce.number().int().min(1).max(5).optional(), body: z.string().trim().max(1000).default(''), name: z.string().trim().min(2).max(60).optional() }).safeParse(Object.fromEntries(form))
  if (!site) return fail('error.not_allowed')
  if (!input.success) return fail('error.bad_value')
  const v = input.data
  if (!remove && !v.stars) return fail('review.pickStars')
  if (!remove && !v.name) return fail('error.bad_value')
  if (!remove && form.get('agree') !== 'on') return fail('buyer.tickFirst')
  if (!(await allowed('care-answer', await clientAddress(), 60, 3600))) return fail('login.tooMany')
  const { error } = await serviceClient().rpc('save_review', { p_tenant: site.tenantId, p_token: v.token, p_stars: (remove ? null : v.stars) as number, p_body: v.body, p_name: v.name ?? '', p_consent: remove ? '' : t('review.agree', { tenant: site.name }), p_user: (await currentUserId()) as string })
  if (error) return dbFail(error)
  revalidatePath('/', 'layout')
  sendSoon()
  return done(remove ? 'review.removed' : 'review.thanks')
}
