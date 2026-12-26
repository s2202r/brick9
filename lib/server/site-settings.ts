'use server'
import { randomUUID } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { parseHex } from '@/lib/domain/theme'
import { staffAction } from './access'
import { cleanPhoto } from './images'
import { dbFail, done, fail, type ActionState } from './result'
import { readPhone } from './site'

const saved = () => { revalidatePath('/', 'layout'); return done('common.saved') }

const look = z.object({ name: z.string().trim().min(2).max(80), accent: z.string().refine((v) => parseHex(v) !== null), scenery: z.enum(['hills', 'plains', 'city', 'photo']) })

/** Name, colour, logo and the picture on the home page. */
export async function saveBrand(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await staffAction(['owner'])
  if (!staff) return fail('error.not_allowed')
  const input = look.safeParse(Object.fromEntries(form))
  if (!input.success) return fail('error.bad_value')
  const id = staff.site.tenantId
  const now = await staff.db.from('tenants').select('logo_path, hero_path').eq('id', id).single()
  if (now.error) return dbFail(now.error)
  const paths = { logo_path: form.get('noLogo') === 'on' ? null : now.data.logo_path, hero_path: now.data.hero_path }
  for (const [field, column] of [['logo', 'logo_path'], ['hero', 'hero_path']] as const) {
    const file = form.get(field)
    if (!(file instanceof File) || file.size === 0) continue
    const body = await cleanPhoto(file)
    if (!body) return fail('plots.badPhoto')
    const path = `${id}/${randomUUID()}.webp`
    const { error } = await staff.db.storage.from('brand').upload(path, body, { contentType: 'image/webp' })
    if (error) return dbFail(error)
    paths[column] = path
  }
  if (input.data.scenery === 'photo' && !paths.hero_path) return fail('look.heroNeeded')
  const { error } = await staff.db.from('tenants').update({ ...input.data, ...paths }).eq('id', id)
  if (error) return dbFail(error)
  const old = [now.data.logo_path !== paths.logo_path && now.data.logo_path, now.data.hero_path !== paths.hero_path && now.data.hero_path].filter((p): p is string => !!p)
  if (old.length > 0) await staff.db.storage.from('brand').remove(old)
  return saved()
}

const template = z.string().trim().min(3).max(160)
const page = z.object({
  headline: template, homeTitle: template, areaTitle: template, about: z.string().trim().max(2000), legalName: z.string().trim().max(160), address: z.string().trim().max(400),
  phone: z.string().trim().max(30), whatsapp: z.string().trim().max(30), email: z.union([z.literal(''), z.email().max(200)]),
})

/** What buyers read and how they get in touch. */
export async function savePublicPage(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await staffAction(['owner'])
  if (!staff) return fail('error.not_allowed')
  const input = page.safeParse(Object.fromEntries(form))
  if (!input.success) return fail('error.bad_value')
  const v = input.data
  const [phone, whatsapp] = [v.phone && (await readPhone(v.phone)), v.whatsapp && (await readPhone(v.whatsapp))]
  if (phone === null || whatsapp === null) return fail('error.bad_phone')
  const tenant = await staff.db.from('tenants').update({ contact_phone: phone || null, whatsapp_phone: whatsapp || null, contact_email: v.email || null }).eq('id', staff.site.tenantId)
  if (tenant.error) return dbFail(tenant.error)
  const { error } = await staff.db.from('tenant_settings').update({ headline_template: v.headline, home_title_template: v.homeTitle, area_title_template: v.areaTitle, about: v.about, legal_name: v.legalName, address: v.address }).eq('tenant_id', staff.site.tenantId)
  return error ? dbFail(error) : saved()
}

const rera = z.object({ state: z.uuid(), number: z.string().trim().min(3).max(80), until: z.union([z.literal(''), z.iso.date()]) })
export async function saveRera(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await staffAction(['owner'])
  if (!staff) return fail('error.not_allowed')
  const input = rera.safeParse(Object.fromEntries(form))
  if (!input.success) return fail('error.bad_value')
  const v = input.data
  const { error } = await staff.db.from('tenant_rera_registrations').upsert({ tenant_id: staff.site.tenantId, state_id: v.state, number: v.number, valid_until: v.until || null }, { onConflict: 'tenant_id,state_id' })
  return error ? dbFail(error) : saved()
}

export async function removeRera(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await staffAction(['owner'])
  const state = z.uuid().safeParse(form.get('state'))
  if (!staff || !state.success) return fail('error.not_allowed')
  const { error } = await staff.db.from('tenant_rera_registrations').delete().eq('tenant_id', staff.site.tenantId).eq('state_id', state.data)
  return error ? dbFail(error) : saved()
}
