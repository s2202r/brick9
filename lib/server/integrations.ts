import 'server-only'
import { cache } from 'react'
import { z } from 'zod'
import { EMAIL_PROVIDERS, reasonOf, SMS_PROVIDERS, type Call, type Config } from '@/lib/domain/providers'
import { isLive, whatsappFromEnv, supabaseSendsEmail } from './env'
import { platformName } from './platform'
import { translatorIn } from './lang'
import { serviceClient } from './supabase'

export type Kind = 'sms' | 'whatsapp' | 'email' | 'hosting'
const saved = z.object({ provider: z.string(), config: z.record(z.string(), z.string()), secrets: z.record(z.string(), z.string()) }).nullable()

/** What the platform admin has typed in, keys included. Never pass this to a component. */
export const integration = cache(async (kind: Kind) => {
  const { data, error } = await serviceClient().rpc('integration_secret', { p_kind: kind })
  if (error) throw new Error(error.message)
  return saved.parse(data)
})

/** WhatsApp Cloud API. One platform app; each tenant has its own number. The admin's screen comes first, then the server's own settings. */
export async function whatsappApp() {
  const own = await integration('whatsapp')
  const base = whatsappFromEnv()
  if (!own) return base.token && base.appSecret && base.verifyToken ? { ...base, token: base.token, appSecret: base.appSecret, verifyToken: base.verifyToken } : null
  const { token, app_secret: appSecret } = own.secrets
  const verifyToken = own.config.verify
  return token && appSecret && verifyToken ? { ...base, token, appSecret, verifyToken } : null
}

/** Supabase Auth waits about five seconds for its hook, so the provider gets four. */
async function deliver(call: Call, accepted: (b: Record<string, unknown>) => boolean, secrets: string[]): Promise<void> {
  // Tests send everything to a stand-in, which gets the real address as part of the path.
  const test = isLive() ? undefined : process.env.PROVIDER_API_URL
  const url = test ? `${test}/provider/${call.url.replace('https://', '')}` : call.url
  let response: Response
  try {
    response = await fetch(url, { method: 'POST', cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(4_000), headers: { ...call.headers, 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(call.body) })
  } catch (error) {
    throw new Error(error instanceof Error && error.name === 'TimeoutError' ? 'No answer in 4 seconds' : 'Could not reach the provider')
  }
  const body = z.record(z.string(), z.unknown()).safeParse(await response.json().catch(() => null)).data ?? null
  // Some providers answer "200" and put the refusal inside, so only their own yes counts.
  if (!response.ok || !body || !accepted(body)) throw new Error(reasonOf(body, response.status, secrets))
}

/** Resolves only when the provider has accepted the message. */
export async function sendCodeByPhone(phone: string, code: string): Promise<void> {
  const own = await integration('sms')
  if (!own) {
    if (process.env.SMS_PROVIDER !== 'console' || isLive()) throw new Error('No SMS provider is set up')
    // The text is fixed: Indian operators deliver only wording registered with them.
    console.info(`[dev otp] ${phone}: ${translatorIn('hi-Latn')('otp.message', { platform: await platformName(), code })}`)
    return
  }
  const provider = SMS_PROVIDERS[own.provider as keyof typeof SMS_PROVIDERS]
  if (!provider) throw new Error('Unknown SMS provider')
  const config: Config = { ...own.config, ...own.secrets }
  if (own.provider === 'whatsapp') {
    const app = await whatsappApp()
    if (!app) throw new Error('Save the WhatsApp key first')
    config.key = app.token
    config.version = app.version
  }
  await deliver(provider.call(phone, code, config), provider.accepted, [config.key ?? ''])
}

export async function sendCodeByEmail(email: string, code: string): Promise<void> {
  const own = await integration('email')
  const provider = own && EMAIL_PROVIDERS[own.provider as keyof typeof EMAIL_PROVIDERS]
  if (!provider) throw new Error('No email provider is set up')
  const name = await platformName()
  const text = `Your login code / Aapka login code: ${code}\n\nIt works for 10 minutes. Do not share it with anyone. If you did not ask for it, ignore this email.\n${name}`
  const html = `<div style="font-family:Arial,sans-serif;max-width:420px;margin:0 auto;padding:24px;color:#13201b"><p style="font-size:16px;margin:0 0 16px">Your login code / Aapka login code:</p><p style="font-size:34px;font-weight:bold;letter-spacing:8px;margin:0 0 16px">${code.replace(/\D/g, '')}</p><p style="font-size:14px;color:#4c5a53;margin:0">It works for 10 minutes. Do not share it with anyone. If you did not ask for it, ignore this email.</p><p style="font-size:14px;color:#4c5a53">${name.replace(/[<>&]/g, '')}</p></div>`
  const config = { ...own.config, ...own.secrets }
  await deliver(provider.call(email, { subject: `${code} is your login code`, html, text }, config), provider.accepted, [config.key ?? ''])
}

export type Ways = { first: 'phone' | 'email'; both: boolean }
/** Email first until SMS is connected. After that the phone, with email beside it if that works too. Where no email can be sent at all, the phone: numbers with a fixed code still log in. */
export const loginWays = cache(async (): Promise<Ways> => {
  const { data, error } = await serviceClient().rpc('active_integrations')
  if (error) throw new Error(error.message)
  const [sms, email] = [data.includes('sms') || (process.env.SMS_PROVIDER === 'console' && !isLive()), data.includes('email')]
  const byEmail = email || supabaseSendsEmail()
  return { first: sms || !byEmail ? 'phone' : 'email', both: byEmail && (!sms || email || !isLive()) }
})
