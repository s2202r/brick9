'use server'
import { createHash, randomBytes } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { normaliseEmail } from '@/lib/domain/providers'
import { getT } from '@/lib/server/lang'
import { currentUserId, staffAction } from './access'
import { dbFail, done, fail, type ActionState } from './result'
import { currentSite, readPhone } from './site'
import { sessionClient } from './supabase'

const inviteSchema = z.object({ name: z.string().trim().min(1).max(80), phone: z.string().max(30).optional(), email: z.string().max(254).optional(), role: z.enum(['agent', 'manager']) })

export async function createInvite(_: ActionState, form: FormData): Promise<ActionState> {
  const t = await getT()
  const staff = await staffAction(['owner'])
  if (!staff) return fail('error.not_allowed')
  const input = inviteSchema.safeParse(Object.fromEntries(form))
  if (!input.success) return fail('error.bad_value')
  const email = input.data.email ? normaliseEmail(input.data.email) : null
  if (input.data.email && !email) return fail('login.badEmail')
  const phone = email ? null : await readPhone(input.data.phone ?? '')
  if (!email && !phone) return fail('login.badPhone')

  const token = randomBytes(32).toString('base64url')
  const { error } = await staff.db.rpc('create_invite', {
    p_tenant: staff.site.tenantId, p_phone: phone as string, p_email: email as string, p_name: input.data.name, p_role: input.data.role,
    p_token_hash: createHash('sha256').update(token).digest('hex'),
  })
  if (error) return dbFail(error)
  const h = await headers()
  const origin = `${h.get('x-forwarded-proto') ?? 'http'}://${h.get('host')}`
  const link = `${origin}/app/invite/${token}`
  revalidatePath('/', 'layout')
  // The link is shown once; only its hash is stored.
  return done('team.inviteReady', {
    link,
    whatsapp: `https://wa.me/${phone?.slice(1) ?? ''}?text=${encodeURIComponent(t('team.inviteMessage', { name: input.data.name, tenant: staff.site.name, link }))}`,
  })
}

export async function revokeInvite(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await staffAction(['owner'])
  const id = z.uuid().safeParse(form.get('id'))
  if (!staff || !id.success) return fail('error.not_allowed')
  const { error } = await staff.db.rpc('revoke_invite', { p_tenant: staff.site.tenantId, p_invite: id.data })
  if (error) return dbFail(error)
  revalidatePath('/', 'layout')
  return done('team.revoked')
}

export async function acceptInvite(_: ActionState, form: FormData): Promise<ActionState> {
  const [site, userId] = [await currentSite(), await currentUserId()]
  const token = z.string().min(20).max(100).safeParse(form.get('token'))
  if (!site || !userId) return fail('error.not_allowed')
  if (!token.success) return fail('error.invite_invalid')
  const { error } = await (await sessionClient()).rpc('accept_invite', { p_tenant: site.tenantId, p_token: token.data })
  if (error) return dbFail(error)
  redirect('/app')
}

const memberSchema = z.object({ id: z.uuid(), role: z.enum(['owner', 'manager', 'agent']), status: z.enum(['active', 'disabled']), cities: z.array(z.uuid()) })

export async function updateMember(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await staffAction(['owner'])
  if (!staff) return fail('error.not_allowed')
  const input = memberSchema.safeParse({ ...Object.fromEntries(form), cities: form.getAll('cities') })
  if (!input.success) return fail('error.bad_value')
  const { id, role, status, cities } = input.data
  const p_tenant = staff.site.tenantId
  const { error } = await staff.db.rpc('update_member', { p_tenant, p_membership: id, p_role: role, p_status: status })
  if (error) return dbFail(error)
  const { error: citiesError } = await staff.db.rpc('set_member_cities', { p_tenant, p_membership: id, p_cities: cities })
  if (citiesError) return dbFail(citiesError)
  revalidatePath('/', 'layout')
  return done('common.saved')
}
