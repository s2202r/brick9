'use server'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { staffAction } from './access'
import { dbFail, done, fail, type ActionState } from './result'

const refresh = () => revalidatePath('/', 'layout')

export async function addLocation(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await staffAction(['owner'])
  const id = z.uuid().safeParse(form.get('id'))
  if (!staff) return fail('error.not_allowed')
  if (!id.success) return fail('error.bad_value')
  const { error } = await staff.db.from('tenant_locations').insert({ tenant_id: staff.site.tenantId, location_id: id.data })
  if (error) return dbFail(error)
  const { count } = await staff.db.from('tenant_locations').select('*', { count: 'exact', head: true }).eq('tenant_id', staff.site.tenantId)
  // The first city is the default until the owner picks another.
  if (count === 1) await staff.db.rpc('set_default_city', { p_tenant: staff.site.tenantId, p_city: id.data })
  refresh()
  return done('common.saved')
}

export async function removeLocation(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await staffAction(['owner'])
  const id = z.uuid().safeParse(form.get('id'))
  if (!staff || !id.success) return fail('error.not_allowed')
  const { data: row } = await staff.db.from('tenant_locations').select('is_default').eq('tenant_id', staff.site.tenantId).eq('location_id', id.data).maybeSingle()
  if (row?.is_default) return fail('areas.defaultStays')
  const { error } = await staff.db.from('tenant_locations').delete().eq('tenant_id', staff.site.tenantId).eq('location_id', id.data)
  if (error) return dbFail(error)
  refresh()
  return done('common.saved')
}

export async function setDefaultCity(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await staffAction(['owner'])
  const id = z.uuid().safeParse(form.get('id'))
  if (!staff || !id.success) return fail('error.not_allowed')
  const { error } = await staff.db.rpc('set_default_city', { p_tenant: staff.site.tenantId, p_city: id.data })
  if (error) return dbFail(error)
  refresh()
  return done('common.saved')
}

export async function moveLocation(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await staffAction(['owner'])
  const order = z.array(z.uuid()).min(1).max(500).safeParse(form.get('order')?.toString().split(','))
  if (!staff || !order.success) return fail('error.not_allowed')
  const { error } = await staff.db.rpc('reorder_locations', { p_tenant: staff.site.tenantId, p_locations: order.data })
  if (error) return dbFail(error)
  refresh()
  return done()
}

export async function requestArea(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await staffAction(['owner'])
  if (!staff) return fail('error.not_allowed')
  const input = z.object({ city: z.uuid(), name: z.string().trim().min(2).max(100), nameHi: z.string().trim().max(100) }).safeParse(Object.fromEntries(form))
  if (!input.success) return fail('error.bad_value')
  const { data, error } = await staff.db.rpc('request_area', { p_tenant: staff.site.tenantId, p_city: input.data.city, p_name_en: input.data.name, p_name_hi: input.data.nameHi })
  if (error) return dbFail(error)
  refresh()
  return done((data as { existing: boolean }).existing ? 'areas.requestExists' : 'areas.requested')
}
