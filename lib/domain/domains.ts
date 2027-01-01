import { cleanHost } from './host'

export type DnsRecord = { type: string; name: string; value: string }
export type DomainStatus = 'waiting_dns' | 'verified' | 'live' | 'error'
/** What the hosting provider says about one hostname. */
export type DomainReport = { verified: boolean; misconfigured: boolean; serving: boolean; records: DnsRecord[] }

/** "https://www.example.in/page" as "www.example.in". Null when it cannot be a public website name. */
export function readDomain(input: string): string | null {
  const host = cleanHost(input.trim().toLowerCase().replace(/^[a-z]+:\/\//, '').replace(/[/?#].*$/, ''))
  return host && /^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]([a-z0-9-]{0,61}[a-z0-9])$/.test(host) ? host : null
}

/** The other half of a pair: the bare name for www, and www for the bare name. Other subdomains stand alone. */
export const twinOf = (host: string, apex: string) => (host === apex ? `www.${apex}` : host === `www.${apex}` ? apex : null)

/** The name that was bought: example.in for plots.example.in, example.co.in for www.example.co.in. Countries sell names under these second parts. */
export function apexOf(host: string): string {
  const parts = host.split('.')
  const two = /^[a-z]{2}$/.test(parts.at(-1)!) && /^(co|com|net|org|firm|gen|ind|info|biz|ltd|plc|me|ac|edu|res|gov|nic)$/.test(parts.at(-2) ?? '')
  return parts.slice(two ? -3 : -2).join('.')
}

/** DNS panels want the part before the domain, and "@" for the domain itself. */
export function recordName(full: string, apex: string): string {
  const name = full.toLowerCase().replace(/\.$/, '')
  return name === apex ? '@' : name.endsWith(`.${apex}`) ? name.slice(0, -apex.length - 1) : name
}

export function domainStatus(before: DomainStatus, r: DomainReport): { status: DomainStatus; error: string | null } {
  if (r.verified && !r.misconfigured) return { status: r.serving ? 'live' : before === 'live' ? 'live' : 'verified', error: null }
  // A site that was working is not taken down for one bad answer; the owner is told what to repair.
  return before === 'live' ? { status: 'live', error: 'dns_changed' } : { status: 'waiting_dns', error: null }
}
