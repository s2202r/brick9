'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { parseLocationCsv } from '@/lib/domain/csv'
import { isMessageKey } from '@/lib/server/lang'
import { platformAdmin } from './access'
import { dbFail, done, fail, type ActionState } from './result'
import { readPhone } from './site'

const refresh = () => revalidatePath('/', 'layout')
const optionalNumber = (min: number, max: number) => z.preprocess((v) => (v === '' || v == null ? null : v), z.coerce.number().min(min).max(max).nullable())
const optionalDate = z.preprocess((v) => v || null, z.iso.date().nullable())
const checked = z.preprocess((v) => v === 'on', z.boolean())

/** Links a tenant to its own WhatsApp number. Tenants cannot do this themselves, because one key speaks for all numbers. */
export async function saveWhatsapp(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await platformAdmin()
  const input = z.object({ tenant: z.uuid(), from: z.string().trim().regex(/^\d{5,30}$/), phone: z.string().max(30) }).safeParse(Object.fromEntries(form))
  if (!admin) return fail('error.not_allowed')
  if (!input.success) return fail('error.bad_value')
  const phone = await readPhone(input.data.phone)
  if (!phone) return fail('error.bad_phone')
  const { error } = await admin.db.rpc('set_whatsapp', { p_tenant: input.data.tenant, p_from_id: input.data.from, p_display: phone, p_active: form.get('active') === 'on' })
  if (error) return dbFail(error)
  refresh()
  return done('common.saved')
}

const locationSchema = z.object({
  name_en: z.string().trim().min(1).max(100),
  name_hi: z.string().trim().max(100),
  slug: z.string().trim().toLowerCase().max(100),
  center_lat: optionalNumber(-90, 90),
  center_lng: optionalNumber(-180, 180),
  sort_order: z.coerce.number().int().min(0).max(100_000),
})

export async function createLocation(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await platformAdmin()
  if (!admin) return fail('error.not_allowed')
  const input = z.object({ parent_id: z.uuid(), level: z.enum(['state', 'district', 'city', 'area']), name_en: z.string().trim().min(1).max(100), name_hi: z.string().trim().max(100) }).safeParse(Object.fromEntries(form))
  if (!input.success) return fail('error.bad_value')
  const { error } = await admin.db.from('locations').insert({ ...input.data, slug: '' })
  if (error) return dbFail(error)
  refresh()
  return done('common.saved')
}

export async function updateLocation(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await platformAdmin()
  const id = z.uuid().safeParse(form.get('id'))
  if (!admin || !id.success) return fail('error.not_allowed')
  const input = locationSchema.safeParse(Object.fromEntries(form))
  if (!input.success) return fail('error.bad_value')
  const { error } = await admin.db.from('locations').update(input.data).eq('id', id.data)
  if (error) return dbFail(error)
  refresh()
  return done('common.saved')
}

export async function setLocationActive(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await platformAdmin()
  const id = z.uuid().safeParse(form.get('id'))
  if (!admin || !id.success) return fail('error.not_allowed')
  const { error } = await admin.db.from('locations').update({ is_active: form.get('active') === 'true' }).eq('id', id.data)
  if (error) return dbFail(error)
  refresh()
  return done('common.saved')
}

export async function deleteLocation(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await platformAdmin()
  const id = z.uuid().safeParse(form.get('id'))
  if (!admin || !id.success) return fail('error.not_allowed')
  const { data, error } = await admin.db.from('locations').delete().eq('id', id.data).select('parent_id').maybeSingle()
  if (error) return dbFail(error)
  refresh()
  redirect(`/admin/locations${data?.parent_id ? `?parent=${data.parent_id}` : ''}`)
}

export async function mergeLocation(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await platformAdmin()
  const input = z.object({ from: z.uuid(), to: z.uuid() }).safeParse(Object.fromEntries(form))
  if (!admin) return fail('error.not_allowed')
  if (!input.success) return fail('error.bad_value')
  const { error } = await admin.db.rpc('merge_location', { p_from: input.data.from, p_to: input.data.to })
  if (error) return dbFail(error)
  refresh()
  if (form.get('stay')) return done('admin.merged')
  redirect(`/admin/locations/${input.data.to}`)
}

export async function approveArea(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await platformAdmin()
  const id = z.uuid().safeParse(form.get('id'))
  if (!admin || !id.success) return fail('error.not_allowed')
  const { error } = await admin.db.rpc('approve_area', { p_location: id.data })
  if (error) return dbFail(error)
  refresh()
  return done('admin.approved')
}

export async function importLocations(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await platformAdmin()
  if (!admin) return fail('error.not_allowed')
  const country = z.uuid().safeParse(form.get('country'))
  const file = form.get('file')
  const text = file instanceof File && file.size > 0 ? (file.size > 1_000_000 ? null : await file.text()) : form.get('csv')?.toString()
  if (!country.success || text === null) return fail('error.bad_value')
  const parsed = parseLocationCsv(text ?? '')
  if ('error' in parsed) {
    const key = `import.${parsed.error}`
    return isMessageKey(key) ? fail(key, { detail: parsed.detail ?? '' }) : fail('error.bad_value')
  }
  const commit = form.get('commit') === 'true'
  const { data, error } = await admin.db.rpc('import_locations', { p_country: country.data, p_rows: parsed.rows, p_commit: commit })
  if (error) return dbFail(error)
  if (commit) refresh()
  return done(undefined, { ...(data as object), csv: text })
}

const unitSchema = z.object({
  location_id: z.uuid(),
  code: z.string().trim().toLowerCase().regex(/^[a-z0-9_]{1,30}$/),
  name_en: z.string().trim().min(1).max(40),
  name_hi: z.string().trim().max(40),
  sqm_factor: z.coerce.number().positive().max(10_000_000),
  sort_order: z.coerce.number().int().min(0).max(1000),
  is_active: checked,
})

export async function saveUnit(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await platformAdmin()
  if (!admin) return fail('error.not_allowed')
  const input = unitSchema.safeParse(Object.fromEntries(form))
  if (!input.success) return fail('error.bad_value')
  const id = z.uuid().safeParse(form.get('id'))
  // A saved plot keeps the size worked out when it was entered, so a corrected factor never changes old plots.
  const { error } = id.success ? await admin.db.from('land_units').update(input.data).eq('id', id.data) : await admin.db.from('land_units').insert(input.data)
  if (error) return dbFail(error)
  refresh()
  return done('common.saved')
}

const ruleSchema = z.object({
  location_id: z.uuid(),
  rule_type: z.enum(['buyer_limit', 'notice', 'stamp_duty']),
  buyer_scope: z.enum(['any', 'outside_state']),
  land_uses: z.array(z.enum(['residential', 'agricultural', 'horticultural', 'commercial', 'industrial', 'mixed'])),
  municipal: z.enum(['any', 'inside', 'outside']),
  max_sqm: z.preprocess((v) => (v === '' ? null : v), z.coerce.number().positive().max(100_000_000).nullable()),
  wording: z.string().trim().min(1).max(1000),
  wording_en: z.string().trim().max(1000),
  wording_hi: z.string().trim().max(1000),
  source_url: z.preprocess((v) => v || null, z.url({ protocol: /^https?$/ }).nullable()),
  effective_from: optionalDate,
  effective_to: optionalDate,
  last_checked: optionalDate,
  internal_note: z.string().trim().max(2000),
  is_active: checked,
})

export async function saveRule(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await platformAdmin()
  if (!admin) return fail('error.not_allowed')
  const input = ruleSchema.safeParse({ ...Object.fromEntries(form), land_uses: form.getAll('land_uses') })
  if (!input.success) return fail('error.bad_value')
  const id = z.uuid().safeParse(form.get('id'))
  const { error } = id.success ? await admin.db.from('state_rules').update(input.data).eq('id', id.data) : await admin.db.from('state_rules').insert(input.data)
  if (error) return dbFail(error)
  refresh()
  return done('common.saved')
}
