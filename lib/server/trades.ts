'use server'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { MAX_WORK_PHOTOS, PRICE_UNITS, PROPERTY_ROLES } from '@/lib/domain/trades'
import type { Role } from '@/lib/domain/types'
import { staffAction } from './access'
import { filesOf, removePictures, storePictures } from './brand'
import { dbFail, done, fail, type ActionState } from './result'

const saved = () => { revalidatePath('/', 'layout'); return done('common.saved') }
const office: Role[] = ['owner', 'manager']

/** What the business does: sells property or not, and its trades. */
export async function saveBusiness(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await staffAction(['owner'])
  if (!staff) return fail('error.not_allowed')
  const input = z.object({ role: z.enum([...PROPERTY_ROLES, 'none']), trades: z.array(z.uuid()).max(8, 'many') }).safeParse({ role: form.get('role'), trades: form.getAll('trades') })
  if (!input.success) return fail(input.error.issues.some((i) => i.message === 'many') ? 'error.too_many_trades' : 'error.bad_value')
  const { role, trades } = input.data
  const { error } = await staff.db.rpc('save_business', { p_tenant: staff.site.tenantId, p_role: (role === 'none' ? null : role) as string, p_trades: trades })
  return error ? dbFail(error) : saved()
}

const offering = z.object({
  id: z.uuid().optional(), trade: z.uuid(), name: z.string().trim().min(2).max(80), detail: z.string().trim().max(500).default(''),
  price: z.union([z.literal('').transform(() => null), z.coerce.number().min(1).max(1_000_000_000)]).default(null), per: z.enum(PRICE_UNITS),
})
export async function saveOffering(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await staffAction(office)
  if (!staff) return fail('error.not_allowed')
  const input = offering.safeParse(Object.fromEntries(form))
  if (!input.success) return fail('error.bad_value')
  const v = input.data
  const row = { name: v.name, detail: v.detail, price_paise: v.price === null ? null : Math.round(v.price * 100), price_unit: v.per }
  const table = staff.db.from('offerings')
  const { error } = v.id
    ? await table.update({ ...row, is_active: form.get('active') === 'on' }).eq('tenant_id', staff.site.tenantId).eq('id', v.id)
    : await table.insert({ ...row, tenant_id: staff.site.tenantId, trade_id: v.trade })
  return error ? dbFail(error) : saved()
}

export async function removeOffering(_: ActionState, form: FormData): Promise<ActionState> {
  const [staff, id] = [await staffAction(office), z.uuid().safeParse(form.get('id'))]
  if (!staff || !id.success) return fail('error.not_allowed')
  const { error } = await staff.db.from('offerings').delete().eq('tenant_id', staff.site.tenantId).eq('id', id.data)
  return error ? dbFail(error) : saved()
}

const work = z.object({
  trade: z.uuid(), title: z.string().trim().min(2).max(80), detail: z.string().trim().max(1000).default(''), place: z.string().trim().max(80).default(''),
  year: z.union([z.literal('').transform(() => null), z.coerce.number().int().min(1950).max(2200)]).default(null),
})
/** Finished work needs the tick that the business did it and may show it. */
export async function addWork(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await staffAction(office)
  if (!staff) return fail('error.not_allowed')
  const input = work.safeParse({ ...Object.fromEntries(form) })
  if (!input.success) return fail('error.bad_value')
  if (form.get('own') !== 'on') return fail('trades.ownFirst')
  const files = filesOf(form, 'photos')
  if (files.length === 0) return fail('plots.choosePhoto')
  if (files.length > MAX_WORK_PHOTOS) return fail('trades.tooManyPhotos', { n: MAX_WORK_PHOTOS })
  const stored = await storePictures(staff.db, staff.site.tenantId, files, 'works')
  if ('failed' in stored) return stored.failed
  const v = input.data
  const { error } = await staff.db.from('works').insert({ tenant_id: staff.site.tenantId, trade_id: v.trade, title: v.title, detail: v.detail, place: v.place, done_year: v.year, photos: stored.paths, permitted_at: new Date().toISOString() })
  if (error) { await removePictures(staff.db, stored.paths, 'works'); return dbFail(error) }
  return saved()
}

export async function removeWork(_: ActionState, form: FormData): Promise<ActionState> {
  const [staff, id] = [await staffAction(office), z.uuid().safeParse(form.get('id'))]
  if (!staff || !id.success) return fail('error.not_allowed')
  const { data, error } = await staff.db.from('works').delete().eq('tenant_id', staff.site.tenantId).eq('id', id.data).select('photos')
  if (error) return dbFail(error)
  await removePictures(staff.db, data.flatMap((w) => w.photos), 'works')
  return saved()
}

async function onTrade(name: 'publish_trade' | 'hide_trade' | 'renew_trade', form: FormData): Promise<ActionState> {
  const [staff, trade] = [await staffAction(office), z.uuid().safeParse(form.get('trade'))]
  if (!staff || !trade.success) return fail('error.not_allowed')
  const { error } = await staff.db.rpc(name, { p_tenant: staff.site.tenantId, p_trade: trade.data })
  return error ? dbFail(error) : saved()
}
export async function publishTrade(_: ActionState, form: FormData): Promise<ActionState> { return onTrade('publish_trade', form) }
export async function hideTrade(_: ActionState, form: FormData): Promise<ActionState> { return onTrade('hide_trade', form) }
export async function renewTrade(_: ActionState, form: FormData): Promise<ActionState> { return onTrade('renew_trade', form) }
