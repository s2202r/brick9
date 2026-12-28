'use server'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { slugFrom } from '@/lib/domain/slug'
import { DEALER_CHECKS } from '@/lib/domain/directory'
import { gstinOk } from '@/lib/domain/billing'
import { rupeesToPaise } from '@/lib/domain/money'
import { domainStatus } from '@/lib/domain/domains'
import { readScene } from '@/lib/domain/scene'
import { changeSlides } from '@/lib/domain/slides'
import { DEFAULT_ACCENT, parseHex } from '@/lib/domain/theme'
import { percentToBps } from '@/lib/domain/visits'
import { platformAdmin } from './access'
import { marksFrom, newSlides, removePictures, taglineFrom } from './brand'
import { domainHost } from './hosting'
import { readPlatformLook } from './public'
import { dbFail, done, fail, type ActionState } from './result'
import { connectAddress } from './dealer-address'
import { sendSoon } from './sender'
import { serviceClient } from './supabase'

const saved = () => { revalidatePath('/', 'layout'); return done('common.saved') }
const reason = z.string().trim().min(3).max(200)

const settings = z.object({
  registered: z.literal('on').optional(),
  price: z.coerce.number().min(1).max(1_000_000), days: z.coerce.number().int().min(1).max(365), free: z.coerce.number().int().min(0).max(100), gst: z.coerce.number().min(0).max(100).default(0),
  prefix: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{1,4}$/), name: z.string().trim().min(1).max(160), address: z.string().trim().min(5).max(400), gstin: z.string().trim().toUpperCase().default(''),
  sac: z.string().trim().regex(/^(\d{4,8})?$/).default(''), email: z.union([z.literal(''), z.email()]), phone: z.string().trim().max(30),
})

export async function saveBillingSettings(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await platformAdmin()
  if (!admin) return fail('error.not_allowed')
  const input = settings.safeParse(Object.fromEntries(form))
  if (!input.success) return fail('error.bad_value')
  const v = input.data
  // Without a GST number nothing of GST is kept: charging it would be wrong.
  const gst = v.registered === 'on'
  if (gst && !gstinOk(v.gstin)) return fail('admin.badGstin')
  const { error } = await admin.db.rpc('save_billing_settings', {
    p_price: rupeesToPaise(v.price), p_days: v.days, p_free: v.free, p_gst_bps: gst ? percentToBps(v.gst) : 0, p_prefix: v.prefix,
    p_seller: { name: v.name, address: v.address, ...(gst && { gstin: v.gstin, stateCode: v.gstin.slice(0, 2), sac: v.sac }), ...(v.email && { email: v.email }), ...(v.phone && { phone: v.phone }) },
  })
  return error ? dbFail(error) : saved()
}

/** Credits a dealer pays for each job of property care. Zero is free. */
export async function saveCareCredits(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await platformAdmin()
  if (!admin) return fail('error.not_allowed')
  const n = z.coerce.number().int().min(0).max(50)
  const input = z.object({ check: n, care: n, work: n }).safeParse(Object.fromEntries(form))
  if (!input.success) return fail('error.bad_value')
  const { error } = await admin.db.rpc('save_care_credits', { p_check: input.data.check, p_care: input.data.care, p_work: input.data.work })
  return error ? dbFail(error) : saved()
}

/** Credits that keep one trade on the website for as long as a listing. */
export async function saveTradeCredits(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await platformAdmin()
  if (!admin) return fail('error.not_allowed')
  const credits = z.coerce.number().int().min(0).max(50).safeParse(form.get('credits'))
  if (!credits.success) return fail('error.bad_value')
  const { error } = await admin.db.rpc('save_trade_credits', { p_credits: credits.data })
  return error ? dbFail(error) : saved()
}

const trade = z.object({ name_en: z.string().trim().min(2).max(60), name_hi: z.string().trim().max(60), sort: z.coerce.number().int().min(0).max(9999) })
export async function saveTrade(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await platformAdmin()
  if (!admin) return fail('error.not_allowed')
  const [input, id] = [trade.safeParse(Object.fromEntries(form)), z.uuid().safeParse(form.get('id'))]
  if (!input.success) return fail('error.bad_value')
  const v = input.data
  const { error } = await admin.db.rpc('save_trade', { p_trade: (id.success ? id.data : null) as string, p_slug: slugFrom(v.name_en), p_name_en: v.name_en, p_name_hi: v.name_hi, p_sort: v.sort, p_active: form.get('active') === 'on' })
  return error ? dbFail(error) : saved()
}

export async function saveBankDetails(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await platformAdmin()
  if (!admin) return fail('error.not_allowed')
  const input = z.object({
    name: z.string().trim().max(160), account: z.string().transform((x) => x.replace(/\s/g, '')).pipe(z.string().regex(/^(\d{6,20})?$/)), ifsc: z.string().trim().toUpperCase().regex(/^([A-Z]{4}0[A-Z0-9]{6})?$/),
    bank: z.string().trim().max(120), upi: z.string().trim().regex(/^([A-Za-z0-9._-]{2,100}@[A-Za-z0-9.-]{2,60})?$/), note: z.string().trim().max(300),
  }).safeParse(Object.fromEntries(form))
  if (!input.success) return fail('admin.badBank')
  const v = input.data
  if (v.account && (!v.name || !v.ifsc || !v.bank)) return fail('admin.badBank')
  const { error } = await admin.db.rpc('save_bank_details', { p_name: v.name, p_account: v.account, p_ifsc: v.ifsc, p_bank: v.bank, p_upi: v.upi, p_note: v.note })
  return error ? dbFail(error) : saved()
}

/** The admin has looked in the bank account. The database adds the credits and makes the bill. */
export async function answerTransfer(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await platformAdmin()
  const input = z.object({ transfer: z.uuid(), approve: z.enum(['yes', 'no']), answer: z.string().trim().max(300).default('') }).safeParse(Object.fromEntries(form))
  if (!admin || !input.success) return fail('error.not_allowed')
  const { error } = await admin.db.rpc('answer_transfer', { p_transfer: input.data.transfer, p_approve: input.data.approve === 'yes', p_answer: input.data.answer })
  if (error) return dbFail(error)
  sendSoon()
  return saved()
}

export async function suspendTenant(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await platformAdmin()
  const id = z.uuid().safeParse(form.get('tenant'))
  if (!admin || !id.success) return fail('error.not_allowed')
  const suspend = form.get('suspend') === 'yes'
  const why = reason.safeParse(form.get('reason'))
  if (suspend && !why.success) return fail('error.reason_needed')
  const { error } = await admin.db.rpc('suspend_tenant', { p_tenant: id.data, p_suspend: suspend, p_reason: why.data ?? '' })
  return error ? dbFail(error) : saved()
}

/** What the admin has seen of a dealer's papers. Nothing ticked takes the mark away. */
export async function verifyTenant(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await platformAdmin()
  const [id, checks] = [z.uuid().safeParse(form.get('tenant')), z.array(z.enum(DEALER_CHECKS)).safeParse(form.getAll('checks'))]
  if (!admin || !id.success || !checks.success) return fail('error.not_allowed')
  const { error } = await admin.db.rpc('verify_tenant', { p_tenant: id.data, p_checks: checks.data })
  return error ? dbFail(error) : saved()
}

export async function setExempt(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await platformAdmin()
  const id = z.uuid().safeParse(form.get('tenant'))
  if (!admin || !id.success) return fail('error.not_allowed')
  const { error } = await admin.db.rpc('set_billing_exempt', { p_tenant: id.data, p_exempt: form.get('exempt') === 'yes' })
  return error ? dbFail(error) : saved()
}

export async function adjustCredits(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await platformAdmin()
  const input = z.object({ tenant: z.uuid(), delta: z.coerce.number().int().min(-1000).max(1000), reason }).safeParse(Object.fromEntries(form))
  if (!admin) return fail('error.not_allowed')
  if (!input.success) return fail('error.bad_value')
  const { error } = await admin.db.rpc('adjust_credits', { p_tenant: input.data.tenant, p_delta: input.data.delta, p_note: input.data.reason })
  return error ? dbFail(error) : saved()
}

export async function closeReport(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await platformAdmin()
  const input = z.object({ report: z.uuid(), answer: reason }).safeParse(Object.fromEntries(form))
  if (!admin) return fail('error.not_allowed')
  if (!input.success) return fail('error.reason_needed')
  const { error } = await admin.db.rpc('close_report', { p_report: input.data.report, p_answer: input.data.answer })
  return error ? dbFail(error) : saved()
}

export async function settleEvent(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await platformAdmin()
  const event = z.string().min(1).max(100).safeParse(form.get('event'))
  if (!admin || !event.success) return fail('error.not_allowed')
  const { error } = await admin.db.rpc('settle_event', { p_event: event.data })
  return error ? dbFail(error) : saved()
}

/** Looks at one domain again. The tenant comes from our own row, not from the form. */
export async function recheckDomain(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await platformAdmin()
  const host = z.string().max(253).safeParse(form.get('host'))
  if (!admin || !host.success) return fail('error.not_allowed')
  const provider = await domainHost()
  if (!provider) return fail('domain.notSetUp')
  const { data: row } = await admin.db.from('tenant_domains').select('tenant_id, hostname, status, kind').eq('hostname', host.data).maybeSingle()
  if (!row) return fail('error.not_found')
  if (row.kind === 'preview') return (await connectAddress(row.tenant_id, row.hostname)) ? saved() : fail('admin.addressStill')
  try {
    const report = await provider.check(row.hostname)
    const { status, error } = domainStatus(row.status, report)
    const { error: lost } = await serviceClient().rpc('set_domain_status', { p_tenant: row.tenant_id, p_host: row.hostname, p_status: status, p_error: error as string, p_records: report.records })
    if (lost) return dbFail(lost)
  } catch (error) {
    console.error(error)
    return fail('domain.noAnswer')
  }
  return saved()
}

/** The platform website's own colour, logo, tab icon and home page photos. */
async function saveLook(form: FormData, change: 'marks' | 'add' | 'change'): Promise<ActionState> {
  const admin = await platformAdmin()
  if (!admin) return fail('error.not_allowed')
  const now = await readPlatformLook()
  const { db } = admin
  let next = { accent: now.accent, logo: now.logo, icon: now.icon, slides: now.slides }
  let [added, old]: (string | null)[][] = [[], []]
  if (change === 'marks') {
    const accent = String(form.get('accent')).toLowerCase()
    const line = taglineFrom(form)
    if (!parseHex(accent) || !line) return fail('error.bad_value')
    const { error } = await db.rpc('save_platform_tagline', { p_tagline: line.text, p_show_name: line.showName })
    if (error) return dbFail(error)
    const marks = await marksFrom(db, 'platform', form, now)
    if ('failed' in marks) return marks.failed
    next = { ...next, accent, logo: marks.logo, icon: marks.icon };
    [added, old] = [marks.added, marks.old]
  } else if (change === 'add') {
    const slides = await newSlides(db, 'platform', form, now.slides)
    if ('failed' in slides) return slides.failed
    next.slides = [...now.slides, ...slides.paths]
    added = slides.paths
  } else {
    const slides = changeSlides(now.slides, String(form.get('slide')), String(form.get('change')))
    if (!slides) return fail('error.unexpected')
    next.slides = slides
    old = now.slides.filter((p) => !slides.includes(p))
  }
  // Null means "none", which the generated type cannot express.
  const { error } = await db.rpc('save_platform_look', { p_accent: next.accent ?? DEFAULT_ACCENT, p_logo: next.logo as string, p_icon: next.icon as string, p_slides: next.slides })
  if (error) { await removePictures(db, added!); return dbFail(error) }
  await removePictures(db, old!)
  return saved()
}
/** The land and the weather on the platform's own website. */
export async function savePlatformScene(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await platformAdmin()
  if (!admin) return fail('error.not_allowed')
  const scene = readScene(form)
  if (!scene) return fail('error.bad_value')
  const { error } = await admin.db.rpc('save_platform_scene', { p_scene: scene })
  return error ? dbFail(error) : saved()
}
export async function savePlatformBrand(_: ActionState, form: FormData): Promise<ActionState> { return saveLook(form, 'marks') }
export async function addPlatformSlides(_: ActionState, form: FormData): Promise<ActionState> { return saveLook(form, 'add') }
export async function changePlatformSlide(_: ActionState, form: FormData): Promise<ActionState> { return saveLook(form, 'change') }

/** Takes a review off the website with a reason both sides can read, or puts it back. The words are never changed. */
export async function hideReview(_: ActionState, form: FormData): Promise<ActionState> {
  const [admin, v] = [await platformAdmin(), z.object({ id: z.uuid(), reason: z.string().trim().max(300) }).safeParse(Object.fromEntries(form))]
  if (!admin) return fail('error.not_allowed')
  if (!v.success) return fail('error.bad_value')
  const { error } = await admin.db.rpc('hide_review', { p_review: v.data.id, p_reason: v.data.reason })
  return error ? dbFail(error) : saved()
}
