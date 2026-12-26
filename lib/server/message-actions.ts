'use server'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { staffAction } from './access'
import { dbFail, done, fail, type ActionState } from './result'
import { sendSoon } from './sender'

export async function saveReminders(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await staffAction(['owner'])
  if (!staff) return fail('error.not_allowed')
  const { error } = await staff.db.from('tenant_settings').update({ buyer_reminders: form.get('reminders') === 'on' }).eq('tenant_id', staff.site.tenantId)
  if (error) return dbFail(error)
  revalidatePath('/', 'layout')
  return done('common.saved')
}

/** A person decides about a message that failed or may have failed. */
export async function settleMessage(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await staffAction(['owner', 'manager'])
  const id = z.uuid().safeParse(form.get('message'))
  if (!staff || !id.success) return fail('error.not_allowed')
  const again = form.get('again') === '1'
  const { error } = await staff.db.rpc('settle_message', { p_tenant: staff.site.tenantId, p_message: id.data, p_again: again })
  if (error) return dbFail(error)
  sendSoon()
  revalidatePath('/', 'layout')
  return done(again ? 'messages.onItsWay' : 'common.saved')
}
