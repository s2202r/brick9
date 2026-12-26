'use server'
import { randomBytes } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { EMAIL_PROVIDERS, normaliseEmail, SMS_PROVIDERS } from '@/lib/domain/providers'
import { platformAdmin } from './access'
import { domainHost, hostingKeyWorks } from './hosting'
import { sendCodeByEmail, sendCodeByPhone } from './integrations'
import { allowed } from './limits'
import { dbFail, done, fail, type ActionState } from './result'
import { readPhone } from './site'

type Field = { name: string; secret?: boolean; optional?: boolean; pattern?: string; type?: string }
const saved = () => { revalidatePath('/', 'layout'); return done('common.saved') }

/** Keys go straight to the vault. An empty key keeps the one already there. */
export async function saveProvider(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await platformAdmin()
  if (!admin) return fail('error.not_allowed')
  const input = z.object({ kind: z.enum(['sms', 'email']), provider: z.string() }).safeParse(Object.fromEntries(form))
  if (!input.success) return fail('error.bad_value')
  const { kind, provider } = input.data
  const table: Record<string, { fields: Field[] }> = kind === 'sms' ? SMS_PROVIDERS : EMAIL_PROVIDERS
  if (!Object.hasOwn(table, provider)) return fail('error.bad_value')
  const [config, secrets, needed]: [Record<string, string>, Record<string, string>, string[]] = [{}, {}, []]
  for (const f of table[provider]!.fields) {
    const value = String(form.get(f.name) ?? '').trim()
    // Header values: printable, no spaces inside.
    if (f.secret) { needed.push(f.name); if (value && !/^[\x21-\x7e]{8,600}$/.test(value)) return fail('admin.badKey'); if (value) secrets[f.name] = value; continue }
    if (!value && f.optional) continue
    const good = f.type === 'email' ? normaliseEmail(value) !== null : f.pattern ? new RegExp(`^(?:${f.pattern})$`).test(value) : value.length > 0 && value.length <= 80 && !/[\r\n<>"]/.test(value)
    if (!good) return fail('error.bad_value')
    config[f.name] = value
  }
  // One without the other would quietly fall back to the provider's own wording.
  if (provider === 'fast2sms' && !config.sender !== !config.template) return fail('admin.senderAndTemplate')
  const { error } = await admin.db.rpc('save_integration', { p_kind: kind, p_provider: provider, p_config: config, p_secrets: secrets, p_needed: needed })
  return error ? dbFail(error) : saved()
}

export async function saveWhatsappApp(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await platformAdmin()
  if (!admin) return fail('error.not_allowed')
  const secret = z.string().trim().regex(/^([\x21-\x7e]{8,1000})?$/)
  const input = z.object({ token: secret, app_secret: secret }).safeParse(Object.fromEntries(form))
  if (!input.success) return fail('admin.badKey')
  const before = await admin.db.from('integrations').select('config').eq('kind', 'whatsapp').maybeSingle()
  if (before.error) return dbFail(before.error)
  // The word Meta asks for when it first calls. It stays the same, because it is typed into Meta's own settings.
  const verify = z.object({ verify: z.string() }).safeParse(before.data?.config).data?.verify ?? randomBytes(18).toString('base64url')
  const { error } = await admin.db.rpc('save_integration', { p_kind: 'whatsapp', p_provider: 'meta', p_config: { verify }, p_secrets: input.data, p_needed: ['token', 'app_secret'] })
  return error ? dbFail(error) : saved()
}

/** The key with which brokers connect their own domains. On vercel.app it also connects the addresses that new brokers already have. */
export async function saveHosting(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await platformAdmin()
  if (!admin) return fail('error.not_allowed')
  const key = z.string().trim().regex(/^[\x21-\x7e]{8,600}$/).safeParse(form.get('key'))
  if (!key.success) return fail('admin.badKey')
  try { if (!(await hostingKeyWorks(key.data))) return fail('admin.hostingKeyWrong') } catch { return fail('domain.noAnswer') }
  const { error } = await admin.db.rpc('save_integration', { p_kind: 'hosting', p_provider: 'vercel', p_config: {}, p_secrets: { key: key.data }, p_needed: ['key'] })
  if (error) return dbFail(error)
  const [provider, rows] = [await domainHost(), await admin.db.from('tenant_domains').select('hostname').eq('kind', 'preview').like('hostname', '%.vercel.app').limit(200)]
  for (const { hostname } of rows.data ?? []) await provider?.add(hostname).catch((e: unknown) => console.error('Address not connected', hostname, e))
  return saved()
}

export async function setProvider(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await platformAdmin()
  const input = z.object({ kind: z.enum(['sms', 'whatsapp', 'email', 'hosting']), on: z.enum(['yes', 'no']) }).safeParse(Object.fromEntries(form))
  if (!admin || !input.success) return fail('error.not_allowed')
  const { error } = await admin.db.rpc('set_integration', { p_kind: input.data.kind, p_active: input.data.on === 'yes' })
  return error ? dbFail(error) : saved()
}

/** Sends a made-up code, so that the admin sees the provider's own answer. It opens nothing. */
export async function testProvider(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await platformAdmin()
  if (!admin) return fail('error.not_allowed')
  if (!(await allowed('provider-test', admin.userId, 15, 3600))) return fail('login.tooMany')
  const kind = form.get('kind')
  const to = String(form.get('to') ?? '')
  try {
    if (kind === 'email') {
      const email = normaliseEmail(to)
      if (!email) return fail('login.badEmail')
      await sendCodeByEmail(email, '123456')
    } else {
      const phone = await readPhone(to)
      if (!phone) return fail('login.badPhone')
      await sendCodeByPhone(phone, '123456')
    }
  } catch (error) {
    return fail('admin.testFailed', { reason: error instanceof Error ? error.message : '' })
  }
  return done('admin.testSent')
}
