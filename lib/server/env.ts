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
export const platformHost = () => cleanHost(need('PLATFORM_HOST'))
export const platformName = () => process.env.PLATFORM_NAME ?? ''

export const hostAliases = () => (isLive() ? new Map<string, string>() : parseHostAliases(process.env.HOST_ALIASES))
export const designPreviewEnabled = () => !isLive() && (process.env.NODE_ENV !== 'production' || process.env.DESIGN_PREVIEW === '1')

/** The hosting provider's API, for connecting tenant domains. Null until it is set up. */
export const hosting = () => {
  const [token, project] = [process.env.HOSTING_TOKEN, process.env.HOSTING_PROJECT_ID]
  if (!token || !project) return null
  // A stand-in address is for tests only.
  const test = isLive() ? undefined : process.env.HOSTING_API_URL
  return { token, project, team: process.env.HOSTING_TEAM_ID ?? null, url: test ?? 'https://api.vercel.com', isTest: test !== undefined }
}
