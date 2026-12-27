/** Host header to a bare lower-case hostname: no port, no trailing dot. Null when it is not a hostname. */
export function cleanHost(header: string | null | undefined): string | null {
  if (!header) return null
  const host = header.trim().toLowerCase().replace(/:\d+$/, '').replace(/\.$/, '')
  if (host.length > 253) return null
  return /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*$/.test(host) ? host : null
}

/** Only same-site paths may follow a login, so a link cannot send someone to another site. */
export function safeNextPath(next: string | null | undefined, fallback: string): string {
  if (!next || !/^\/(?![/\\])[\w\-./?=&%]*$/.test(next)) return fallback
  // The login page sends people who are logged in onwards; never back to itself.
  if (/^\/(app|admin)\/login/.test(next)) return fallback
  return next
}

/** "a.example=b.localhost,c.example=d.localhost": lets test deployments stand in for a tenant host. */
export function parseHostAliases(value: string | undefined): Map<string, string> {
  const map = new Map<string, string>()
  for (const pair of value?.split(',') ?? []) {
    const [from, to] = pair.split('=').map((s) => cleanHost(s))
    if (from && to) map.set(from, to)
  }
  return map
}

/** The first address of a new tenant, with * where its name goes. Vercel secures only one level under vercel.app, so there the name is joined with a dash. */
export const tenantHostPattern = (platform: string) => (platform.endsWith('.vercel.app') ? platform.replace('.vercel.app', '-*.vercel.app') : `*.${platform}`)

/** example.in for both example.in and www.example.in. */
export const bareName = (host: string) => host.replace(/^www\./, '')

/** Whether a name has the shape of the free addresses that brokers get. */
export function isTenantAddress(host: string, platform: string): boolean {
  const [before, after] = tenantHostPattern(platform).split('*')
  return host.length > before!.length + after!.length && host.startsWith(before!) && host.endsWith(after!)
}

/** Where a visitor of one of the platform's addresses should go instead, or null to stay. The server's first address keeps the admin screens, so a broken domain never locks the admin out. */
export function platformRedirect(host: string, path: string, server: string | null, main: string | null): string | null {
  if (!main || host === main) return null
  return host !== server || /^\/(|pricing|privacy|terms|signup|onboarding|policies\/.*|dealers(\/.*)?)$/.test(path) ? main : null
}
