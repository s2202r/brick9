'use server'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { staffAction } from './access'
import { getT } from './lang'
import { dbFail, done, fail, type ActionState } from './result'

export type Place = { id: string; name: string }

/** The places inside one place; without one, the states. The whole list is far too long to send at once. */
export async function placesIn(parent: string | null): Promise<Place[] | null> {
  const staff = await staffAction(['owner'])
  const id = z.uuid().nullable().safeParse(parent)
  if (!staff || !id.success) return null
  let query = staff.db.from('locations').select('id, name_en, name_hi').in('approval', ['approved', 'pending']).eq('is_active', true).order('sort_order').order('name_en')
  query = id.data ? query.eq('parent_id', id.data) : query.eq('level', 'state')
  const { data, error } = await query
  if (error) return null
  const t = await getT()
  return data.map((l) => ({ id: l.id, name: t.place(l) }))
}

/** Several areas of one city at once. One that is there already is left as it is. */
export async function addAreas(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await staffAction(['owner'])
  const ids = z.array(z.uuid()).min(1).max(200).safeParse(form.getAll('id'))
  if (!staff) return fail('error.not_allowed')
  if (!ids.success) return fail('areas.pickOne')
  const { error } = await staff.db.from('tenant_locations').upsert(ids.data.map((location_id) => ({ tenant_id: staff.site.tenantId, location_id })), { onConflict: 'tenant_id,location_id', ignoreDuplicates: true })
  if (error) return dbFail(error)
  revalidatePath('/', 'layout')
  return done('common.saved')
}
