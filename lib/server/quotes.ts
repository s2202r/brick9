'use server'
import { createHash, randomBytes } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { billRupees } from '@/lib/domain/credit-total'
import { rupeesToPaise } from '@/lib/domain/money'
import { MAX_QUOTE_LINES, MAX_QUOTE_STAGES } from '@/lib/domain/quotes'
import { PRICE_UNITS } from '@/lib/domain/trades'
import type { Role } from '@/lib/domain/types'
import { percentToBps } from '@/lib/domain/visits'
import { staffAction } from './access'
import { getT } from './lang'
import { dbFail, done, fail, type ActionState } from './result'
import { readPhone } from './site'

const office: Role[] = ['owner', 'manager']
const saved = () => { revalidatePath('/', 'layout'); return done('common.saved') }
const none = z.literal('').transform(() => null)
const twoDecimals = (n: number) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6

const quote = z.object({
  quote: z.uuid().nullable(), replaces: z.uuid().nullable(), enquiry: z.uuid().nullable(),
  name: z.string().trim().min(1).max(80), phone: z.string().max(30), title: z.string().trim().min(1).max(120), place: z.string().trim().max(200), terms: z.string().trim().max(4000),
  gst: z.union([none, z.coerce.number().min(0).max(40)]), valid: z.iso.date(),
  lines: z.array(z.object({ name: z.string().trim().min(1).max(200), detail: z.string().trim().max(500), per: z.enum(PRICE_UNITS), qty: z.coerce.number().min(0.01).max(10_000_000).refine(twoDecimals), rate: z.coerce.number().min(0.01).max(1_000_000_000) })).min(1).max(MAX_QUOTE_LINES),
  stages: z.array(z.object({ name: z.string().trim().min(1).max(120), percent: z.coerce.number().min(0.01).max(100) })).max(MAX_QUOTE_STAGES),
})

/** Rows of a list on the form: the same field names once for every row. A row left empty is not there. */
const rowsOf = (form: FormData, fields: string[], prefix: string) => {
  const columns = fields.map((f) => form.getAll(`${prefix}_${f}`).map(String))
  return columns[0]!.map((_, i) => Object.fromEntries(fields.map((f, k) => [f, columns[k]![i] ?? '']))).filter((r) => fields.some((f) => f !== 'per' && r[f]!.trim() !== ''))
}

export async function saveQuote(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await staffAction(office)
  if (!staff) return fail('error.not_allowed')
  const get = (k: string) => form.get(k) ?? ''
  const input = quote.safeParse({ ...Object.fromEntries(['name', 'phone', 'title', 'place', 'terms', 'gst', 'valid'].map((k) => [k, get(k)])), ...Object.fromEntries(['quote', 'replaces', 'enquiry'].map((k) => [k, form.get(k) || null])),
    lines: rowsOf(form, ['name', 'detail', 'per', 'qty', 'rate'], 'line'), stages: rowsOf(form, ['name', 'percent'], 'stage') })
  if (!input.success) return fail(input.error.issues.some((i) => i.path[0] === 'lines') ? 'quotes.badLines' : 'error.bad_value')
  const v = input.data
  const phone = await readPhone(v.phone)
  if (!phone) return fail('error.bad_phone')
  const stages = v.stages.map((s) => ({ name: s.name, bps: percentToBps(s.percent) }))
  if (stages.length > 0 && stages.reduce((n, s) => n + s.bps, 0) !== 10_000) return fail('quotes.badStages')
  // Null means "there is none", which the generated types cannot express.
  const { data, error } = await staff.db.rpc('save_quote', {
    p_tenant: staff.site.tenantId, p_quote: v.quote as string, p_replaces: v.replaces as string, p_enquiry: v.enquiry as string, p_name: v.name, p_phone: phone, p_title: v.title, p_place: v.place,
    p_items: v.lines.map((l) => ({ name: l.name, detail: l.detail, per: l.per, qty: Math.round(l.qty * 100) / 100, ratePaise: rupeesToPaise(l.rate) })), p_gst_bps: percentToBps(v.gst ?? 0), p_stages: stages, p_terms: v.terms, p_valid: v.valid,
  })
  if (error) return dbFail(error)
  revalidatePath('/', 'layout')
  redirect(`/app/quotes/${data}`)
}

const makeLink = async (page: 'quote' | 'review') => {
  const [token, h] = [randomBytes(32).toString('base64url'), await headers()]
  return { hash: createHash('sha256').update(token).digest('hex'), link: `${h.get('x-forwarded-proto') ?? 'http'}://${h.get('host')}/${page}/${token}` }
}
const share = (phone: string, text: string) => `https://wa.me/${phone.slice(1)}?text=${encodeURIComponent(text)}`

/** Sends a draft for good, or makes one more link to a quotation that is out already. */
export async function sendQuote(_: ActionState, form: FormData): Promise<ActionState> {
  const [staff, id, t] = [await staffAction(office), z.uuid().safeParse(form.get('id')), await getT()]
  if (!staff || !id.success) return fail('error.not_allowed')
  const { hash, link } = await makeLink('quote')
  const { data: phone, error } = await staff.db.rpc('send_quote', { p_tenant: staff.site.tenantId, p_quote: id.data, p_hash: hash })
  if (error) return dbFail(error)
  const { data: q } = await staff.db.from('quotes').select('title, total_paise').eq('tenant_id', staff.site.tenantId).eq('id', id.data).single()
  revalidatePath('/', 'layout')
  return done('quotes.linkReady', { link, whatsapp: share(phone, t('quotes.linkMessage', { tenant: staff.site.name, title: q?.title ?? '', total: billRupees(q?.total_paise ?? 0), link })) })
}

export async function moveQuote(_: ActionState, form: FormData): Promise<ActionState> {
  const [staff, v] = [await staffAction(office), z.object({ id: z.uuid(), to: z.enum(['withdrawn', 'done', 'deleted']) }).safeParse(Object.fromEntries(form))]
  if (!staff || !v.success) return fail('error.not_allowed')
  const { error } = await staff.db.rpc('move_quote', { p_tenant: staff.site.tenantId, p_quote: v.data.id, p_to: v.data.to })
  if (error) return dbFail(error)
  if (v.data.to !== 'deleted') return saved()
  revalidatePath('/', 'layout')
  redirect('/app/quotes')
}

/** The link a buyer writes a review with, after a deal. */
export async function issueReviewLink(_: ActionState, form: FormData): Promise<ActionState> {
  const [staff, id, t] = [await staffAction(office), z.uuid().safeParse(form.get('id')), await getT()]
  if (!staff || !id.success) return fail('error.not_allowed')
  const { hash, link } = await makeLink('review')
  const { data: phone, error } = await staff.db.rpc('issue_review_link', { p_tenant: staff.site.tenantId, p_deal: id.data, p_hash: hash })
  if (error) return dbFail(error)
  return done('quotes.linkReady', { link, whatsapp: share(phone, t('reviews.linkMessage', { tenant: staff.site.name, link })) })
}

/** An answer to a review, or a request that the platform looks at it. The review itself stays as it is. */
export async function answerReview(_: ActionState, form: FormData): Promise<ActionState> {
  const [staff, v] = [await staffAction(office), z.object({ id: z.uuid(), reply: z.string().trim().max(1000).optional(), ask: z.string().trim().min(3).max(500).optional() }).safeParse(Object.fromEntries(form))]
  if (!staff) return fail('error.not_allowed')
  if (!v.success) return fail('error.bad_value')
  const { error } = await staff.db.rpc('answer_review', { p_tenant: staff.site.tenantId, p_review: v.data.id, p_reply: v.data.reply ?? '', p_ask: (v.data.ask ?? null) as string })
  return error ? dbFail(error) : saved()
}
