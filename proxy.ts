import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { cleanHost, platformRedirect } from '@/lib/domain/host'
import { hostAliases, platformHost, publishableKey, supabaseUrl } from '@/lib/server/env'
import { platformIdentity, type PlatformIdentity } from '@/lib/server/platform'
import { resolveHost, type Site } from '@/lib/server/site'
import { cookieOptions } from '@/lib/server/supabase'
import { filesInside } from '@/lib/server/files'

const TTL_MS = 15_000
const OPEN_WHEN_SUSPENDED = /^\/(app|app-icon|media|manifest\.webmanifest|sw\.js|privacy|terms|my-visit|my-property|quote|review|v|report)(\/|$)/
const NOT_A_PAGE = /^\/(media|app-icon|mark|og|(?:site|manifest)\.webmanifest|sw\.js|robots\.txt|sitemap\.xml)(\/|$)/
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

let identity: { is: PlatformIdentity; until: number } | null = null
/** The platform's own addresses. A database that does not answer must not take the first address away. */
async function platform(fresh = false): Promise<PlatformIdentity> {
  if (fresh || !identity || identity.until < Date.now()) {
    try { identity = { is: await platformIdentity(), until: Date.now() + TTL_MS } } catch (error) { console.error(error) }
  }
  return identity?.is ?? { name: null, hosts: [], main: null, brokers: null }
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
  // On a server of our own, Next.js asks itself for the page after an action that redirects, always as "localhost". Without an answer the browser opens the page at the right address.
  if (host === 'localhost' && platformHost() !== host) return new NextResponse(null, { status: 404 })
  // A private file, opened with the signed link the app gave out a moment ago. Storage checks the signature; nobody's login goes along.
  if (pathname.startsWith('/storage/v1/object/sign/') && filesInside() && (request.method === 'GET' || request.method === 'HEAD')) {
    return NextResponse.rewrite(new URL(pathname + search, supabaseUrl()), { request: { headers: new Headers() } })
  }
  // Internal routes exist only as rewrite targets.
  if (/^\/(t|platform|site-not-found)(\/|$)/.test(pathname)) return missing()

  const server = platformHost()
  // Both questions go to the database at once; most hosts are dealers'.
  const asked = host === server ? null : findSite(host)
  asked?.catch(() => {})
  let own = await platform()
  let isPlatform = host === server || own.hosts.includes(host)
  const site = isPlatform ? null : await asked
  if (!isPlatform && !site) {
    // An address that was connected a moment ago.
    own = await platform(true)
    isPlatform = own.hosts.includes(host)
  }
  if (!isPlatform && !site) return missing()

  const elsewhere = isPlatform && (request.method === 'GET' || request.method === 'HEAD') && platformRedirect(host, pathname, server, own.main)
  if (elsewhere) {
    const port = request.headers.get('host')?.match(/:\d+$/)?.[0] ?? ''
    // Not permanent: the admin may choose another address, and browsers never forget a permanent one.
    return NextResponse.redirect(new URL(`${request.nextUrl.protocol}//${elsewhere}${port}${pathname}${search}`), 307)
  }

  if (site?.kind === 'custom' && site.primaryHost && site.primaryHost !== host) {
    const port = request.headers.get('host')?.match(/:\d+$/)?.[0] ?? ''
    return NextResponse.redirect(new URL(`${request.nextUrl.protocol}//${site.primaryHost}${port}${pathname}${search}`), 308)
  }

  if (site?.movedTo && (request.method === 'GET' || request.method === 'HEAD')) {
    const port = request.headers.get('host')?.match(/:\d+$/)?.[0] ?? ''
    return NextResponse.redirect(new URL(`${request.nextUrl.protocol}//${site.movedTo}${port}${pathname}${search}`), 307)
  }

  const headers = new Headers(request.headers)
  for (const name of [...headers.keys()]) if (name.startsWith('x-tenant') || name.startsWith('x-site')) headers.delete(name)

  // A suspended dealer's plots are not shown. Their own app, and the pages a buyer has a right to, stay open.
  if (site?.status === 'suspended' && !OPEN_WHEN_SUSPENDED.test(pathname)) {
    return NextResponse.rewrite(to(`/t/${encodeURIComponent(host)}/closed`), { request: { headers }, status: 503, headers: { 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'no-store' } })
  }

  const needsSession = /^\/(app|admin|signup|onboarding)(\/|$)/.test(pathname)
  // Public pages say "My account" to somebody who is logged in, so an ageing login must be renewed there too. Nobody else pays for it.
  const loggedIn = !NOT_A_PAGE.test(pathname) && request.cookies.getAll().some((c) => /^sb-.+-auth-token(\.\d+)?$/.test(c.name))
  const changed = needsSession || loggedIn ? await refreshSession(request) : []
  if (changed.length > 0) headers.set('cookie', request.headers.get('cookie') ?? '')

  // A folder named sitemap.xml is special to Next.js and would be built once for everybody.
  const inside = pathname === '/' ? '' : pathname === '/sitemap.xml' ? '/site-map' : pathname
  const prefix = isPlatform ? '/platform' : `/t/${encodeURIComponent(host)}`
  const response = NextResponse.rewrite(to(prefix + inside), { request: { headers } })
  for (const { name, value, options } of changed) response.cookies.set(name, value, options)
  if (needsSession || loggedIn) response.headers.set('Cache-Control', 'private, no-store')
  if (needsSession || (isPlatform ? !/^\/(dealers(\/.*)?|pricing|terms|privacy|policies\/.*|mark|site\.webmanifest|robots\.txt|media\/.*)?$/.test(pathname) : !site || site.kind === 'preview' || site.isSample)) response.headers.set('X-Robots-Tag', 'noindex, nofollow')
  return response
}

export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'] }
