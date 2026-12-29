import 'server-only'
import { randomBytes } from 'node:crypto'
import { recordName, type DnsRecord } from '@/lib/domain/domains'
import { bareName, tenantHostPattern } from '@/lib/domain/host'
import { platformHost } from './env'
import { domainHost, hostingReady, type DomainHost } from './hosting'
import { platformIdentity } from './platform'
import { serviceClient } from './supabase'

/** The free address of a new dealer, with * where the name goes: under the platform's own domain if the admin chose that, else under the server's first address. */
export async function dealerPattern(): Promise<string> {
  const { brokers } = await platformIdentity()
  return brokers && (await hostingReady()) ? `*.${brokers}` : tenantHostPattern(platformHost()!)
}

/** Asks the hosting provider to serve a dealer's free address, and notes a problem for the admin. Never throws: the business is open already. */
export async function connectAddress(tenant: string, host: string): Promise<boolean> {
  // A first address on a domain of its own was set up with a wildcard.
  const first = platformHost()!
  if (!first.endsWith('.vercel.app') && host.endsWith(`.${first}`)) return true
  let problem: string | null
  try {
    const provider = await domainHost()
    const added = await provider?.add(host)
    problem = !added ? 'no_hosting' : !added.ok ? added.reason : (await provider!.dns(host)).ok ? null : 'dns_missing'
  } catch (failure) {
    console.error('Address not connected', host, failure)
    problem = 'no_answer'
  }
  // Null means "none", which the generated type cannot express.
  const { error } = await serviceClient().rpc('set_address_problem', { p_tenant: tenant, p_host: host, p_error: problem as string })
  if (error) console.error('Address state not saved', host, error.message)
  return problem === null
}

/** Whether any name under this domain reaches us, and the one DNS line that makes it so. A name nobody asked for before is tried, because a missing answer is remembered for a while.
 *  It is added for a moment, as a dealer's would be: a key that opens only this project gets "not found" for any other name. */
export async function anyNameWorks(provider: DomainHost, host: string): Promise<{ ok: boolean; record: DnsRecord | null }> {
  const base = bareName(host)
  const trial = `check-${randomBytes(5).toString('hex')}.${base}`
  const added = await provider.add(trial)
  if (!added.ok) throw new Error(`Hosting provider: the trial name was refused as ${added.reason}`)
  try {
    const dns = await provider.dns(trial)
    return { ok: dns.ok, record: dns.cname ? { type: 'CNAME', name: recordName(`*.${base}`, added.apex), value: dns.cname } : null }
  } finally {
    await provider.remove(trial).catch((failure) => console.error('Trial name not removed', trial, failure))
  }
}
