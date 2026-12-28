'use server'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { readSocial, SOCIAL } from '@/lib/domain/social'
import { readScene } from '@/lib/domain/scene'
import { HERO_MODELS, MAX_HERO } from '@/lib/domain/hero'
import { changeSlides } from '@/lib/domain/slides'
import { parseHex } from '@/lib/domain/theme'
import { staffAction } from './access'
import { marksFrom, newSlides, removePictures, taglineFrom } from './brand'
import { dbFail, done, fail, type ActionState } from './result'
import { readPhone } from './site'

const saved = () => { revalidatePath('/', 'layout'); return done('common.saved') }

const look = z.object({ name: z.string().trim().min(2).max(80), accent: z.string().refine((v) => parseHex(v) !== null) })

/** Name, tagline, colour, logo and tab icon. */
export async function saveBrand(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await staffAction(['owner'])
  if (!staff) return fail('error.not_allowed')
  const [input, line] = [look.safeParse(Object.fromEntries(form)), taglineFrom(form)]
  if (!input.success || !line) return fail('error.bad_value')
  const id = staff.site.tenantId
  const now = await staff.db.from('tenants').select('logo_path, icon_path').eq('id', id).single()
  if (now.error) return dbFail(now.error)
  const marks = await marksFrom(staff.db, id, form, { logo: now.data.logo_path, icon: now.data.icon_path })
  if ('failed' in marks) return marks.failed
  const { error } = await staff.db.from('tenants').update({ ...input.data, tagline: line.text, show_name: line.showName, logo_path: marks.logo, icon_path: marks.icon }).eq('id', id)
  if (error) { await removePictures(staff.db, marks.added); return dbFail(error) }
  await removePictures(staff.db, marks.old)
  return saved()
}

const hero = z.object({ model: z.enum(HERO_MODELS), plots: z.array(z.uuid()).max(MAX_HERO) })

/** The 3D picture on the home page and whether the uploaded photos are shown. Picks that are not this dealer's are dropped here and would never be drawn. */
export async function saveHero(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await staffAction(['owner'])
  if (!staff) return fail('error.not_allowed')
  const input = hero.safeParse({ model: form.get('model'), plots: form.getAll('plots') })
  if (!input.success) return fail('error.bad_value')
  const id = staff.site.tenantId
  const [now, own] = await Promise.all([staff.db.from('tenants').select('scenery, hero_paths').eq('id', id).single(), staff.db.from('plots').select('id').eq('tenant_id', id).in('id', input.data.plots)])
  if (now.error ?? own.error) return dbFail((now.error ?? own.error)!)
  const photos = now.data!.hero_paths.length > 0 && form.get('photos') === 'on'
  const { error } = await staff.db.from('tenants').update({
    hero_model: input.data.model, hero_plots: input.data.plots.filter((x) => own.data!.some((p) => p.id === x)),
    ...(photos ? { scenery: 'photo' } : now.data!.scenery === 'photo' && { scenery: 'hills' }),
  }).eq('id', id)
  return error ? dbFail(error) : saved()
}

/** The land and the weather on the home page and on top of the other pages. */
export async function saveScene(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await staffAction(['owner'])
  if (!staff) return fail('error.not_allowed')
  const scene = readScene(form)
  if (!scene) return fail('error.bad_value')
  const { error } = await staff.db.from('tenants').update({ hero_land: scene.home.land, hero_weather: scene.home.weather, head_land: scene.head?.land ?? null, head_weather: scene.head?.weather ?? null }).eq('id', staff.site.tenantId)
  return error ? dbFail(error) : saved()
}

/** The first photos also turn the slider on, so nobody uploads and sees no change. */
export async function addSlides(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await staffAction(['owner'])
  if (!staff) return fail('error.not_allowed')
  const id = staff.site.tenantId
  const now = await staff.db.from('tenants').select('hero_paths').eq('id', id).single()
  if (now.error) return dbFail(now.error)
  const added = await newSlides(staff.db, id, form, now.data.hero_paths)
  if ('failed' in added) return added.failed
  const { error } = await staff.db.from('tenants').update({ hero_paths: [...now.data.hero_paths, ...added.paths], ...(now.data.hero_paths.length === 0 && { scenery: 'photo' }) }).eq('id', id)
  if (error) { await removePictures(staff.db, added.paths); return dbFail(error) }
  return saved()
}

export async function changeSlide(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await staffAction(['owner'])
  if (!staff) return fail('error.not_allowed')
  const id = staff.site.tenantId
  const now = await staff.db.from('tenants').select('hero_paths, scenery').eq('id', id).single()
  if (now.error) return dbFail(now.error)
  const next = changeSlides(now.data.hero_paths, String(form.get('slide')), String(form.get('change')))
  if (!next) return fail('error.unexpected')
  const { error } = await staff.db.from('tenants').update({ hero_paths: next, ...(next.length === 0 && now.data.scenery === 'photo' && { scenery: 'hills' }) }).eq('id', id)
  if (error) return dbFail(error)
  await removePictures(staff.db, now.data.hero_paths.filter((p) => !next.includes(p)))
  return saved()
}

const template = z.string().trim().min(3).max(160)
const page = z.object({
  headline: template, homeTitle: template, areaTitle: template, about: z.string().trim().max(2000), legalName: z.string().trim().max(160), address: z.string().trim().max(400),
  phone: z.string().trim().max(30), whatsapp: z.string().trim().max(30), email: z.union([z.literal(''), z.email().max(200)]),
})

/** Whether the platform's dealer list shows this dealer. */
export async function saveListed(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await staffAction(['owner'])
  if (!staff) return fail('error.not_allowed')
  const { error } = await staff.db.from('tenants').update({ in_directory: form.get('listed') === 'on' }).eq('id', staff.site.tenantId)
  return error ? dbFail(error) : saved()
}

/** What buyers read and how they get in touch. */
export async function savePublicPage(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await staffAction(['owner'])
  if (!staff) return fail('error.not_allowed')
  const input = page.safeParse(Object.fromEntries(form))
  if (!input.success) return fail('error.bad_value')
  const v = input.data
  const [phone, whatsapp] = [v.phone && (await readPhone(v.phone)), v.whatsapp && (await readPhone(v.whatsapp))]
  if (phone === null || whatsapp === null) return fail('error.bad_phone')
  const social: Record<string, string> = {}
  for (const k of SOCIAL) {
    const typed = form.get(`social_${k}`)?.toString().trim()
    const link = typed && readSocial(k, typed)
    if (link === null) return fail('error.bad_social')
    if (link) social[k] = link
  }
  const tenant = await staff.db.from('tenants').update({ contact_phone: phone || null, whatsapp_phone: whatsapp || null, contact_email: v.email || null }).eq('id', staff.site.tenantId)
  if (tenant.error) return dbFail(tenant.error)
  const { error } = await staff.db.from('tenant_settings').update({ headline_template: v.headline, home_title_template: v.homeTitle, area_title_template: v.areaTitle, about: v.about, legal_name: v.legalName, address: v.address, social }).eq('tenant_id', staff.site.tenantId)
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
