import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { cleanHost } from '@/lib/domain/host'
import { hostAliases, platformHost, publishableKey, supabaseUrl } from '@/lib/server/env'
import { resolveHost, type Site } from '@/lib/server/site'
import { cookieOptions } from '@/lib/server/supabase'

const TTL_MS = 15_000
const OPEN_WHEN_SUSPENDED = /^\/(app|app-icon|media|manifest\.webmanifest|sw\.js|privacy|terms|my-visit|v|report)(\/|$)/
const known = new Map<string, { site: Site; until: number }>()

async function findSite(host: string): Promise<Site | null> {
  const hit = known.get(host)
  if (hit && hit.until > Date.now()) return hit.site
  const site = await resolveHost(host)
  if (known.size > 1000) known.clear()
  if (site) known.set(host, { site, until: Date.now() + TTL_MS })
  else known.delete(host)
  return site
}

/** Refreshes an ageing login here, because pages cannot write cookies. */
async function refreshSession(request: NextRequest) {
  const changed: { name: string; value: string; options: object }[] = []
  const supabase = createServerClient(supabaseUrl(), publishableKey(), {
    cookieOptions,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        for (const cookie of list) {
          request.cookies.set(cookie.name, cookie.value)
          changed.push(cookie)
        }
      },
    },
  })
  await supabase.auth.getClaims()
  return changed
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl

  // Signed by the caller, and reached on whatever address that service was given.
  if (pathname.startsWith('/api/hooks/')) return NextResponse.next()

  const to = (path: string) => { const url = request.nextUrl.clone(); url.pathname = path; return url }
  const missing = () => NextResponse.rewrite(to('/site-not-found'), { status: 404 })

  const rawHost = cleanHost(request.headers.get('host'))
  const host = rawHost && (hostAliases().get(rawHost) ?? rawHost)
  if (!host) return missing()
  // Internal routes exist only as rewrite targets.
  if (/^\/(t|platform|site-not-found)(\/|$)/.test(pathname)) return missing()

  const isPlatform = host === platformHost()
  const site = isPlatform ? null : await findSite(host)
  if (!isPlatform && !site) return missing()

  if (site?.kind === 'custom' && site.primaryHost && site.primaryHost !== host) {
    const port = request.headers.get('host')?.match(/:\d+$/)?.[0] ?? ''
    return NextResponse.redirect(new URL(`${request.nextUrl.protocol}//${site.primaryHost}${port}${pathname}${search}`), 308)
  }

  const needsSession = /^\/(app|admin|signup|onboarding)(\/|$)/.test(pathname)
  const changed = needsSession ? await refreshSession(request) : []

  const headers = new Headers(request.headers)
  for (const name of [...headers.keys()]) if (name.startsWith('x-tenant') || name.startsWith('x-site')) headers.delete(name)

  // A suspended broker's plots are not shown. Their own app, and the pages a buyer has a right to, stay open.
  if (site?.status === 'suspended' && !OPEN_WHEN_SUSPENDED.test(pathname)) {
    return NextResponse.rewrite(to(`/t/${encodeURIComponent(host)}/closed`), { request: { headers }, status: 503, headers: { 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'no-store' } })
  }

  // A folder named sitemap.xml is special to Next.js and would be built once for everybody.
  const inside = pathname === '/' ? '' : pathname === '/sitemap.xml' ? '/site-map' : pathname
  const prefix = isPlatform ? '/platform' : `/t/${encodeURIComponent(host)}`
  const response = NextResponse.rewrite(to(prefix + inside), { request: { headers } })
  for (const { name, value, options } of changed) response.cookies.set(name, value, options)
  if (needsSession) response.headers.set('Cache-Control', 'private, no-store')
  if (needsSession || (isPlatform ? !/^\/(pricing|terms|privacy|policies\/.*|mark|robots\.txt|media\/.*)?$/.test(pathname) : !site || site.kind === 'preview' || site.isSample)) response.headers.set('X-Robots-Tag', 'noindex, nofollow')
  return response
}

export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'] }
