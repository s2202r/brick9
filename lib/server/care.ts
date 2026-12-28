'use server'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { ANSWERS, CARE_SERVICES, CARE_TYPES, HOURS, ITEMS, METHODS, MONTHS, PAPERS, PLAN_KINDS, SPOTS } from '@/lib/domain/care'
import { parseLatLng } from '@/lib/domain/leads'
import { rupeesToPaise } from '@/lib/domain/money'
import type { Role } from '@/lib/domain/types'
import { staffAction, type Staff } from './access'
import { cleanDocument, cleanPhoto } from './images'
import { getT } from './lang'
import { dbFail, done, fail, type ActionState } from './result'
import { sendSoon } from './sender'
import { readPhone } from './site'

const office: Role[] = ['owner', 'manager']
const everyone: Role[] = ['owner', 'manager', 'agent']
const saved = () => { revalidatePath('/', 'layout'); sendSoon(); return done('common.saved') }
const answer = async (error: { message: string; code?: string } | null) => (error ? dbFail(error) : saved())
const rupees = z.coerce.number().min(1).max(1_000_000_000)
const text = (max: number) => z.string().trim().max(max).default('')
const name = z.string().trim().min(2).max(80)
const months = z.coerce.number().refine((n) => (MONTHS as readonly number[]).includes(n))
const area = z.union([z.literal('').transform(() => null), z.uuid()]).default(null)

/** Checks who asks and what they typed, once for every button here. */
async function ask<T>(form: FormData, roles: Role[], shape: z.ZodType<T>): Promise<{ staff: Staff; v: T; tenant: string } | { no: ActionState }> {
  const staff = await staffAction(roles)
  if (!staff) return { no: await fail('error.not_allowed') }
  const input = shape.safeParse(Object.fromEntries(form))
  return input.success ? { staff, v: input.data, tenant: staff.site.tenantId } : { no: await fail('error.bad_value') }
}

// ------------------------------------------------------------- what the dealer offers
export async function saveCareService(_: ActionState, form: FormData): Promise<ActionState> {
  const r = await ask(form, ['owner'], z.object({ id: z.uuid().optional(), kind: z.enum(CARE_SERVICES), name, detail: text(500), price: z.union([z.literal('').transform(() => null), rupees]).default(null), months: months.optional(), active: z.literal('on').optional() }))
  if ('no' in r) return r.no
  const { id, kind, price, active, ...rest } = r.v
  const row = { name: rest.name, detail: rest.detail, price_paise: price === null ? null : rupeesToPaise(price), months: kind === 'care' ? (rest.months ?? 1) : kind === 'caretaker' ? 1 : null, is_active: !id || active === 'on' }
  const table = r.staff.db.from('care_services')
  const { error } = id ? await table.update(row).eq('tenant_id', r.tenant).eq('id', id).eq('kind', kind) : await table.insert({ ...row, kind, tenant_id: r.tenant })
  return answer(error)
}

export async function saveCarePay(_: ActionState, form: FormData): Promise<ActionState> {
  const r = await ask(form, ['owner'], z.object({ upi: z.string().trim().regex(/^([A-Za-z0-9._-]{2,100}@[A-Za-z0-9.-]{2,60})?$/), note: text(400) }))
  if ('no' in r) return r.no
  const { error } = await r.staff.db.from('tenant_settings').update({ care_upi: r.v.upi, care_pay_note: r.v.note }).eq('tenant_id', r.tenant)
  return answer(error)
}

// ------------------------------------------------------------- the property and its owner
const place = z.object({ type: z.enum(CARE_TYPES), label: z.string().trim().min(1).max(160), details: text(1000), area, point: z.string().trim().max(80).default('') })
const pointOf = (typed: string) => (typed === '' ? { lat: null, lng: null } : parseLatLng(typed))

export async function addCareProperty(_: ActionState, form: FormData): Promise<ActionState> {
  const r = await ask(form, office, place.extend({ name, phone: z.string().max(30) }))
  if ('no' in r) return r.no
  const [phone, point] = [await readPhone(r.v.phone), pointOf(r.v.point)]
  if (!phone) return fail('error.bad_phone')
  if (!point) return fail('plots.badPoint')
  // Null means "not known yet", which the generated types cannot express.
  const { data, error } = await r.staff.db.rpc('add_care_property', { p_tenant: r.tenant, p_name: r.v.name, p_phone: phone, p_area: r.v.area as string, p_type: r.v.type, p_label: r.v.label, p_details: r.v.details, p_lat: point.lat as number, p_lng: point.lng as number })
  if (error) return dbFail(error)
  revalidatePath('/', 'layout')
  redirect(`/app/care/${data}`)
}

export async function saveCareProperty(_: ActionState, form: FormData): Promise<ActionState> {
  const r = await ask(form, office, place.extend({ property: z.uuid() }))
  if ('no' in r) return r.no
  const point = pointOf(r.v.point)
  if (!point) return fail('plots.badPoint')
  return answer((await r.staff.db.rpc('save_care_property', { p_tenant: r.tenant, p_property: r.v.property, p_area: r.v.area as string, p_type: r.v.type, p_label: r.v.label, p_details: r.v.details, p_lat: point.lat as number, p_lng: point.lng as number })).error)
}

/** Puts a cleaned file into the property's own folder, and takes it away again when the row is refused. */
async function store(staff: Staff, property: string, kind: 'photo' | 'paper' | 'bill', file: { body: Buffer; type: string; ext: string }, row: (path: string) => PromiseLike<{ error: { message: string; code?: string } | null }>): Promise<ActionState> {
  const files = staff.db.storage.from('care')
  const path = `${staff.site.tenantId}/${property}/${kind}-${randomUUID()}.${file.ext}`
  const up = await files.upload(path, file.body, { contentType: file.type })
  if (up.error) return fail('error.not_allowed')
  const { error } = await row(path)
  if (!error) return saved()
  await files.remove([path])
  return dbFail(error)
}

export async function addCarePaper(_: ActionState, form: FormData): Promise<ActionState> {
  const r = await ask(form, office, z.object({ property: z.uuid(), kind: z.enum(PAPERS), file: z.instanceof(File) }))
  if ('no' in r) return r.no
  const file = await cleanDocument(r.v.file)
  if (!file) return fail('care.badFile')
  return store(r.staff, r.v.property, 'paper', file, (path) => r.staff.db.rpc('add_care_paper', { p_tenant: r.tenant, p_property: r.v.property, p_kind: r.v.kind, p_path: path }))
}

/** A new link to the land owner's page. It is shown once; only its hash is kept. Older links keep working. */
export async function issueCareLink(_: ActionState, form: FormData): Promise<ActionState> {
  const r = await ask(form, office, z.object({ client: z.uuid() }))
  if ('no' in r) return r.no
  const token = randomBytes(32).toString('base64url')
  const { data: phone, error } = await r.staff.db.rpc('issue_care_link', { p_tenant: r.tenant, p_client: r.v.client, p_hash: createHash('sha256').update(token).digest('hex') })
  if (error) return dbFail(error)
  const [t, h] = [await getT(), await headers()]
  const link = `${h.get('x-forwarded-proto') ?? 'http'}://${h.get('host')}/my-property/${token}`
  revalidatePath('/', 'layout')
  return done('care.linkReady', { link, whatsapp: `https://wa.me/${phone.slice(1)}?text=${encodeURIComponent(t('care.linkMessage', { tenant: r.staff.site.name, link }))}` })
}

export async function closeCareLinks(_: ActionState, form: FormData): Promise<ActionState> {
  const r = await ask(form, office, z.object({ client: z.uuid() }))
  return 'no' in r ? r.no : answer((await r.staff.db.rpc('close_care_links', { p_tenant: r.tenant, p_client: r.v.client })).error)
}

// ------------------------------------------------------------- a job, from the price to the visit
export async function newCareJob(_: ActionState, form: FormData): Promise<ActionState> {
  const r = await ask(form, office, z.object({ property: z.uuid(), kind: z.enum(['check', 'work']), name, note: text(1000), price: rupees, words: text(1000) }))
  if ('no' in r) return r.no
  const { data, error } = await r.staff.db.rpc('new_care_job', { p_tenant: r.tenant, p_property: r.v.property, p_kind: r.v.kind, p_name: r.v.name, p_note: r.v.note, p_price: rupeesToPaise(r.v.price), p_words: r.v.words })
  if (error) return dbFail(error)
  revalidatePath('/', 'layout')
  redirect(`/app/care/jobs/${data}`)
}

const job = z.object({ job: z.uuid() })
export async function quoteCareJob(_: ActionState, form: FormData): Promise<ActionState> {
  const r = await ask(form, office, job.extend({ price: rupees, words: text(1000) }))
  return 'no' in r ? r.no : answer((await r.staff.db.rpc('quote_care_job', { p_tenant: r.tenant, p_job: r.v.job, p_price: rupeesToPaise(r.v.price), p_words: r.v.words })).error)
}
export async function acceptCareJob(_: ActionState, form: FormData): Promise<ActionState> {
  const r = await ask(form, office, job.extend({ said: text(300) }))
  return 'no' in r ? r.no : answer((await r.staff.db.rpc('accept_care_job', { p_tenant: r.tenant, p_job: r.v.job, p_said: r.v.said })).error)
}
export async function assignCareJob(_: ActionState, form: FormData): Promise<ActionState> {
  const r = await ask(form, office, job.extend({ member: z.uuid(), due: z.iso.date() }))
  return 'no' in r ? r.no : answer((await r.staff.db.rpc('assign_care_job', { p_tenant: r.tenant, p_job: r.v.job, p_member: r.v.member, p_due: r.v.due })).error)
}
export async function cancelCareJob(_: ActionState, form: FormData): Promise<ActionState> {
  const r = await ask(form, office, job.extend({ reason: text(300) }))
  return 'no' in r ? r.no : answer((await r.staff.db.rpc('cancel_care_job', { p_tenant: r.tenant, p_job: r.v.job, p_reason: r.v.reason })).error)
}

// ------------------------------------------------------------- on the land
export async function startCareJob(_: ActionState, form: FormData): Promise<ActionState> {
  const r = await ask(form, everyone, job)
  return 'no' in r ? r.no : answer((await r.staff.db.rpc('start_care_job', { p_tenant: r.tenant, p_job: r.v.job })).error)
}

const spot = z.object({ job: z.uuid(), lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180), accuracy: z.number().min(0).max(100_000) })
export async function arriveCareJob(input: z.input<typeof spot>): Promise<{ ok: boolean; message: string }> {
  const [t, staff, v] = [await getT(), await staffAction(everyone), spot.safeParse(input)]
  if (!staff || !v.success) return { ok: false, message: t('error.not_allowed') }
  const { data, error } = await staff.db.rpc('care_arrive', { p_tenant: staff.site.tenantId, p_job: v.data.job, p_lat: v.data.lat, p_lng: v.data.lng, p_accuracy: v.data.accuracy })
  if (error) return { ok: false, message: (await dbFail(error))!.message! }
  const r = z.object({ ok: z.boolean(), why: z.string().nullable(), distance: z.number().nullable(), accuracy: z.number() }).parse(data)
  if (!r.ok) return { ok: false, message: r.why === 'weak_gps' ? t('care.weakGps', { n: r.accuracy }) : t('care.tooFar', { n: r.distance ?? 0 }) }
  revalidatePath('/', 'layout')
  return { ok: true, message: t('care.arrived') }
}
export async function carePlaceReason(_: ActionState, form: FormData): Promise<ActionState> {
  const r = await ask(form, office, job.extend({ reason: text(300) }))
  return 'no' in r ? r.no : answer((await r.staff.db.rpc('care_place_reason', { p_tenant: r.tenant, p_job: r.v.job, p_reason: r.v.reason })).error)
}

export async function addCarePhoto(_: ActionState, form: FormData): Promise<ActionState> {
  const r = await ask(form, everyone, job.extend({ property: z.uuid(), spot: z.enum(SPOTS), file: z.instanceof(File) }))
  if ('no' in r) return r.no
  const body = await cleanPhoto(r.v.file)
  if (!body) return fail('care.badFile')
  return store(r.staff, r.v.property, 'photo', { body, type: 'image/webp', ext: 'webp' }, (path) => r.staff.db.rpc('add_care_photo', { p_tenant: r.tenant, p_job: r.v.job, p_spot: r.v.spot, p_path: path }))
}
export async function removeCarePhoto(_: ActionState, form: FormData): Promise<ActionState> {
  const r = await ask(form, everyone, job.extend({ photo: z.uuid() }))
  if ('no' in r) return r.no
  const { data, error } = await r.staff.db.rpc('remove_care_photo', { p_tenant: r.tenant, p_job: r.v.job, p_photo: r.v.photo })
  if (error) return dbFail(error)
  if (data) await r.staff.db.storage.from('care').remove([data])
  return saved()
}

/** Saves what is there. With "send" pressed it is handed in as well, and the database says what is missing. */
export async function saveCareReport(_: ActionState, form: FormData): Promise<ActionState> {
  const r = await ask(form, everyone, job.extend({ summary: text(2000), then: z.enum(['keep', 'send']).default('keep') }))
  if ('no' in r) return r.no
  const answers = ITEMS.flatMap((item) => {
    const given = z.enum(ANSWERS).safeParse(form.get(`a.${item}`))
    return given.success ? [{ item, answer: given.data, note: given.data === 'ok' ? '' : String(form.get(`n.${item}`) ?? '').slice(0, 500) }] : []
  })
  const args = { p_tenant: r.tenant, p_job: r.v.job }
  const { error } = await r.staff.db.rpc('save_care_report', { ...args, p_answers: answers, p_summary: r.v.summary })
  if (error) return dbFail(error)
  if (r.v.then === 'keep') return saved()
  const sent = await r.staff.db.rpc('submit_care_job', args)
  if (!sent.error) return saved()
  revalidatePath('/', 'layout')
  return dbFail(sent.error)
}
export async function returnCareJob(_: ActionState, form: FormData): Promise<ActionState> {
  const r = await ask(form, office, job.extend({ note: text(500) }))
  return 'no' in r ? r.no : answer((await r.staff.db.rpc('return_care_job', { p_tenant: r.tenant, p_job: r.v.job, p_note: r.v.note })).error)
}
export async function sendCareReport(_: ActionState, form: FormData): Promise<ActionState> {
  const r = await ask(form, office, job)
  return 'no' in r ? r.no : answer((await r.staff.db.rpc('send_care_report', { p_tenant: r.tenant, p_job: r.v.job })).error)
}

// ------------------------------------------------------------- money and the plan
export async function addCareCost(_: ActionState, form: FormData): Promise<ActionState> {
  const r = await ask(form, office, job.extend({ property: z.uuid(), name, amount: rupees, file: z.instanceof(File).optional() }))
  if ('no' in r) return r.no
  const add = (path: string | null) => r.staff.db.rpc('add_care_cost', { p_tenant: r.tenant, p_job: r.v.job, p_name: r.v.name, p_amount: rupeesToPaise(r.v.amount), p_path: path as string })
  if (!r.v.file || r.v.file.size === 0) return answer((await add(null)).error)
  const file = await cleanDocument(r.v.file)
  return file ? store(r.staff, r.v.property, 'bill', file, add) : fail('care.badFile')
}
export async function removeCareCost(_: ActionState, form: FormData): Promise<ActionState> {
  const r = await ask(form, office, z.object({ cost: z.uuid() }))
  if ('no' in r) return r.no
  const { data, error } = await r.staff.db.rpc('remove_care_cost', { p_tenant: r.tenant, p_cost: r.v.cost })
  if (error) return dbFail(error)
  if (data) await r.staff.db.storage.from('care').remove([data])
  return saved()
}
export async function addCareReceipt(_: ActionState, form: FormData): Promise<ActionState> {
  const r = await ask(form, office, job.extend({ amount: rupees, method: z.enum(METHODS), on: z.iso.date(), note: text(200), correction: z.literal('on').optional() }))
  if ('no' in r) return r.no
  if (r.v.correction && !r.v.note) return fail('error.reason_needed')
  const paise = rupeesToPaise(r.v.amount)
  return answer((await r.staff.db.rpc('add_care_receipt', { p_tenant: r.tenant, p_job: r.v.job, p_amount: r.v.correction ? -paise : paise, p_method: r.v.method, p_on: r.v.on, p_note: r.v.note })).error)
}
export async function saveCarePlan(_: ActionState, form: FormData): Promise<ActionState> {
  const r = await ask(form, office, z.object({ property: z.uuid(), plan: z.uuid().optional(), kind: z.enum(PLAN_KINDS), name, months: months.default(1), price: rupees, next: z.iso.date() }))
  return 'no' in r ? r.no : answer((await r.staff.db.rpc('save_care_plan', { p_tenant: r.tenant, p_property: r.v.property, p_plan: (r.v.plan ?? null) as string, p_kind: r.v.kind, p_name: r.v.name, p_months: r.v.kind === 'caretaker' ? 1 : r.v.months, p_price: rupeesToPaise(r.v.price), p_next: r.v.next })).error)
}
export async function moveCarePlan(_: ActionState, form: FormData): Promise<ActionState> {
  const r = await ask(form, office, z.object({ plan: z.uuid(), to: z.enum(['active', 'paused', 'ended']), said: text(300) }))
  return 'no' in r ? r.no : answer((await r.staff.db.rpc('move_care_plan', { p_tenant: r.tenant, p_plan: r.v.plan, p_to: r.v.to, p_said: r.v.said })).error)
}

// ------------------------------------------------------------- caretakers
export async function saveCaretaker(_: ActionState, form: FormData): Promise<ActionState> {
  const r = await ask(form, office, z.object({ id: z.uuid().optional(), name, phone: z.string().max(30), note: text(500), seen: z.union([z.literal('').transform(() => null), z.iso.date()]).default(null), agreed: z.literal('on').optional() }))
  if ('no' in r) return r.no
  if (!r.v.id && !r.v.agreed) return fail('buyer.tickFirst')
  const phone = await readPhone(r.v.phone)
  if (!phone) return fail('error.bad_phone')
  return answer((await r.staff.db.rpc('save_caretaker', { p_tenant: r.tenant, p_caretaker: (r.v.id ?? null) as string, p_name: r.v.name, p_phone: phone, p_note: r.v.note, p_id_seen: r.v.seen as string })).error)
}
export async function removeCaretaker(_: ActionState, form: FormData): Promise<ActionState> {
  const r = await ask(form, office, z.object({ id: z.uuid() }))
  return 'no' in r ? r.no : answer((await r.staff.db.rpc('remove_caretaker', { p_tenant: r.tenant, p_caretaker: r.v.id })).error)
}
export async function setPlanCaretaker(_: ActionState, form: FormData): Promise<ActionState> {
  const r = await ask(form, office, z.object({ plan: z.uuid(), caretaker: z.uuid(), hours: z.enum(HOURS) }))
  return 'no' in r ? r.no : answer((await r.staff.db.rpc('set_plan_caretaker', { p_tenant: r.tenant, p_plan: r.v.plan, p_caretaker: r.v.caretaker, p_hours: r.v.hours })).error)
}
