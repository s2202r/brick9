import 'server-only'
import { cleanHost, parseHostAliases } from '@/lib/domain/host'

function need(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`Missing environment variable ${name}. See .env.example`)
  return value
}

/** The live site. Vercel previews also run with NODE_ENV=production, so VERCEL_ENV decides when it is set. */
export const isLive = () => (process.env.VERCEL_ENV ? process.env.VERCEL_ENV === 'production' : process.env.NODE_ENV === 'production' && process.env.LOCAL_BUILD !== '1')

export const supabaseUrl = () => need('SUPABASE_URL')
export const publishableKey = () => need('SUPABASE_PUBLISHABLE_KEY')
export const secretKey = () => need('SUPABASE_SECRET_KEY')
/** The address this server was set up with. It always works; `platformAddress` in platform.ts is the one the admin chose. */
export const platformHost = () => cleanHost(need('PLATFORM_HOST'))
/** Used until the admin has given a name. */
export const serverPlatformName = () => process.env.PLATFORM_NAME ?? ''

export const hostAliases = () => (isLive() ? new Map<string, string>() : parseHostAliases(process.env.HOST_ALIASES))
export const designPreviewEnabled = () => !isLive() && (process.env.NODE_ENV !== 'production' || process.env.DESIGN_PREVIEW === '1')

/** This server's public address, when the app runs on a server of its own. Dealers point their domains there. */
export const serverIp = () => process.env.SERVER_IP || null

/** Whether Supabase sends login emails itself. On a server of our own it has no mail server unless one is named, and then it says "sent" and sends nothing. */
export const supabaseSendsEmail = () => !serverIp() || !supabaseUrl().startsWith('http://') || !!process.env.SMTP_HOST

/** The hosting provider's project, for connecting tenant domains. The key comes from the admin's screen, or from here. */
export const hostingFromEnv = () => {
  const project = process.env.HOSTING_PROJECT_ID
  if (!project) return null
  // A stand-in address is for tests only.
  const test = isLive() ? undefined : process.env.HOSTING_API_URL
  return { token: process.env.HOSTING_TOKEN || null, project, team: process.env.HOSTING_TEAM_ID ?? null, url: test ?? 'https://api.vercel.com', isTest: test !== undefined }
}

/** WhatsApp settings from the server's environment. `whatsappApp` puts what the admin has saved before these. */
export const whatsappFromEnv = () => {
  const version = process.env.WHATSAPP_API_VERSION || 'v25.0'
  return {
    token: process.env.WHATSAPP_TOKEN, appSecret: process.env.WHATSAPP_APP_SECRET, verifyToken: process.env.WHATSAPP_VERIFY_TOKEN, version,
    langs: (process.env.WHATSAPP_LANGS || 'hi,en').split(',').map((l) => l.trim()), url: (isLive() ? undefined : process.env.WHATSAPP_API_URL) ?? `https://graph.facebook.com/${version}`,
  }
}

/** Keys for notifications on staff phones. Null until they are set up. */
export const webPush = () => {
  const [publicKey, privateKey, contact] = [process.env.PUSH_PUBLIC_KEY, process.env.PUSH_PRIVATE_KEY, process.env.PUSH_CONTACT]
  return publicKey && privateKey && contact ? { publicKey, privateKey, contact, testHost: isLive() ? null : (process.env.PUSH_TEST_HOST ?? null) } : null
}

/** Razorpay. Null until it is set up. A live key is refused until RAZORPAY_LIVE says "yes", so real money cannot move by accident. */
export const razorpay = () => {
  const [keyId, keySecret, webhookSecret] = [process.env.RAZORPAY_KEY_ID, process.env.RAZORPAY_KEY_SECRET, process.env.RAZORPAY_WEBHOOK_SECRET]
  if (!keyId || !keySecret || !webhookSecret) return null
  const testMode = keyId.startsWith('rzp_test_')
  if (!testMode && process.env.RAZORPAY_LIVE !== 'yes') return null
  return { keyId, keySecret, webhookSecret, testMode, url: (isLive() ? undefined : process.env.RAZORPAY_API_URL) ?? 'https://api.razorpay.com' }
}

/** Proves that a call to the sender comes from our own database. */
export const jobSecret = () => process.env.JOB_SECRET || null

/** Where a tenant's site opens. Messages are written outside any request, so the address cannot come from one. */
export function originOf(host: string): string {
  if (process.env.NODE_ENV !== 'production' || process.env.LOCAL_BUILD === '1') return `http://${host}:${process.env.PORT || 3000}`
  // On a test site a tenant opens under another name, and only that name works.
  return `https://${[...hostAliases()].find(([, to]) => to === host)?.[0] ?? host}`
}
