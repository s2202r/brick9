'use server'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { staffAction } from './access'
import { dbFail, done, fail, type ActionState } from './result'

const refresh = () => revalidatePath('/', 'layout')

async function requestFor(form: FormData) {
  const staff = await staffAction(['owner'])
  const id = z.uuid().safeParse(form.get('request'))
  return staff && id.success ? { db: staff.db, args: { p_tenant: staff.site.tenantId, p_request: id.data } } : null
}

export async function eraseBuyer(_: ActionState, form: FormData): Promise<ActionState> {
  const r = await requestFor(form)
  if (!r) return fail('error.not_allowed')
  if (form.get('called') !== 'on') return fail('requests.callFirst')
  const files = await r.db.rpc('care_files_of', r.args)
  if (files.error) return dbFail(files.error)
  const { data, error } = await r.db.rpc('erase_buyer', r.args)
  if (error) return dbFail(error)
  // Nothing points to them any more. A file that stays behind is reported, not hidden.
  if (files.data.length > 0) {
    const gone = await r.db.storage.from('care').remove(files.data)
    if (gone.error || gone.data.length < files.data.length) console.error('Property care files left after an erasure', files.data.length - (gone.data?.length ?? 0))
  }
  refresh()
  return done(data ? 'requests.erased' : 'requests.nothingHeld')
}

export async function closeRequest(_: ActionState, form: FormData): Promise<ActionState> {
  const r = await requestFor(form)
  const input = z.object({ status: z.enum(['done', 'refused']), answer: z.string().trim().max(500).default('') }).safeParse(Object.fromEntries(form))
  if (!r) return fail('error.not_allowed')
  if (!input.success) return fail('error.bad_value')
  const { error } = await r.db.rpc('close_privacy', { ...r.args, p_status: input.data.status, p_answer: input.data.answer })
  if (error) return dbFail(error)
  refresh()
  return done('common.saved')
}
