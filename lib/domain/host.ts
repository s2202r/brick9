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
