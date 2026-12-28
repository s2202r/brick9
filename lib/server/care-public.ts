import 'server-only'
import { cache } from 'react'
import { z } from 'zod'
import { ANSWERS, CARE_KINDS, CARE_TYPES, HOURS, PLAN_KINDS, PLAN_STEPS, SPOTS, STEPS } from '@/lib/domain/care'
import { serviceClient } from './supabase'

const cost = z.object({ id: z.string(), name: z.string(), pricePaise: z.number(), status: z.enum(['asked', 'yes', 'no']), bill: z.boolean() })
const report = z.object({ by: z.string().nullable(), arrived: z.string().nullable(), distance: z.number().nullable(), placeReason: z.string().nullable(), sent: z.string(), summary: z.string(),
  answers: z.array(z.object({ item: z.string(), answer: z.enum(ANSWERS), note: z.string() })), photos: z.array(z.object({ id: z.string(), spot: z.enum(SPOTS), at: z.string() })) })
const job = z.object({ id: z.string(), kind: z.enum(CARE_KINDS), name: z.string(), status: z.enum(STEPS), due: z.string().nullable(), reason: z.string(), created: z.string(), pricePaise: z.number().nullable(), words: z.string(),
  duePaise: z.number(), paidPaise: z.number(), costs: z.array(cost), report: report.nullable() })
const plan = z.object({ id: z.string(), name: z.string(), months: z.number(), kind: z.enum(PLAN_KINDS), hours: z.enum(HOURS).nullable(), caretaker: z.string().nullable(), pricePaise: z.number().nullable(), next: z.string().nullable(), status: z.enum(PLAN_STEPS) })
const page = z.object({ name: z.string(), zone: z.string(), pay: z.object({ upi: z.string(), note: z.string() }), properties: z.array(z.object({ id: z.string(), label: z.string(), type: z.enum(CARE_TYPES), area: z.object({ name_en: z.string(), name_hi: z.string() }).nullable(), plans: z.array(plan), jobs: z.array(job) })) })
export type ClientPage = z.infer<typeof page>
export type ClientJob = z.infer<typeof job>

export const isToken = (token: string) => /^[A-Za-z0-9_-]{43}$/.test(token)

/** The land owner's page. The token in the address is their key; without the right one there is nothing. */
export const clientPage = cache(async (tenant: string, token: string): Promise<ClientPage | null> => {
  if (!isToken(token)) return null
  const { data, error } = await serviceClient().rpc('care_client_page', { p_tenant: tenant, p_token: token })
  if (error) throw new Error(error.message)
  return page.nullable().parse(data)
})

/** One photo or bill, only while the report it belongs to is on that person's page. */
export async function clientFile(tenant: string, token: string, file: string): Promise<Blob | null> {
  if (!isToken(token) || !z.uuid().safeParse(file).success) return null
  const db = serviceClient()
  const { data: path, error } = await db.rpc('care_client_file', { p_tenant: tenant, p_token: token, p_file: file })
  if (error) throw new Error(error.message)
  return path ? (await db.storage.from('care').download(path)).data : null
}
