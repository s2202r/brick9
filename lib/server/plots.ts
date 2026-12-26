'use server'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { rupeesToPaise } from '@/lib/domain/money'
import { round } from '@/lib/domain/area'
import { FACINGS } from '@/lib/domain/types'
import { staffAction } from './access'
import { dbFail, fail, type ActionState } from './result'

const FT = 0.3048
const optionalFeet = z.preprocess((v) => (v === '' || v === null ? undefined : v), z.coerce.number().positive().max(10_000).optional()).transform((v) => (v === undefined ? null : round(v * FT, 2)))

const draftSchema = z.object({
  area: z.uuid(),
  size: z.coerce.number().positive().max(10_000_000),
  unit: z.uuid(),
  rate: z.coerce.number().positive().max(100_000_000),
  road: optionalFeet,
  front: optionalFeet,
  depth: optionalFeet,
  facing: z.preprocess((v) => v || null, z.enum(FACINGS).nullable()),
})

/** Drafts only. Paper checks and publishing arrive in Phase 2. Size, price and code are set by the database. */
export async function createDraftPlot(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await staffAction(['owner', 'manager'])
  if (!staff) return fail('error.not_allowed')
  const input = draftSchema.safeParse(Object.fromEntries(form))
  if (!input.success) return fail('error.bad_value')
  const v = input.data
  const { error } = await staff.db.from('plots').insert({
    tenant_id: staff.site.tenantId, location_id: v.area, size_entered: v.size, size_unit_id: v.unit, rate_paise: rupeesToPaise(v.rate),
    road_width_m: v.road, front_m: v.front, depth_m: v.depth, facing: v.facing,
    // The generated type asks for these; the database fills them and refuses them from a client.
  } as never)
  if (error) return dbFail(error)
  redirect('/app/plots')
}
