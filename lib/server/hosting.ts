import 'server-only'
import { z } from 'zod'
import { recordName, type DnsRecord, type DomainReport } from '@/lib/domain/domains'
import { hostingFromEnv } from './env'
import { integration } from './integrations'

/** What the app needs from whoever hosts it. Another host means another implementation of this. */
export interface DomainHost {
  /** Asks for a hostname. Sending visitors on to the main one is done by proxy.ts, not by the host. */
  add(host: string): Promise<{ ok: true; apex: string } | { ok: false; reason: 'taken' | 'invalid' }>
  check(host: string): Promise<DomainReport & { apex: string }>
  /** Whether a name leads here, and the CNAME value that would make it. The name need not be added first. */
  dns(host: string): Promise<{ ok: boolean; cname: string | null }>
  remove(host: string): Promise<void>
}

const verification = z.array(z.object({ type: z.string(), domain: z.string(), value: z.string() })).optional()
const projectDomain = z.object({ name: z.string(), apexName: z.string(), verified: z.boolean(), verification })
const config = z.object({
  misconfigured: z.boolean(),
  recommendedIPv4: z.array(z.object({ rank: z.number(), value: z.array(z.string()) })).default([]),
  recommendedCNAME: z.array(z.object({ rank: z.number(), value: z.string() })).default([]),
})
const failure = z.object({ error: z.object({ code: z.string() }) })

/** The project and a key for it. What the admin saved comes before the server's own setting. */
async function access() {
  const env = hostingFromEnv()
  if (!env) return null
  const token = (await integration('hosting'))?.secrets.key ?? env.token
  return token ? { ...env, token } : null
}
export const hostingReady = async () => (await access()) !== null

/** Whether a key opens this project. Asked before the key is saved, so a wrong one is not found out by a broker. */
export async function hostingKeyWorks(token: string): Promise<boolean> {
  const env = hostingFromEnv()
  if (!env) return false
  const url = new URL(`/v9/projects/${encodeURIComponent(env.project)}/domains`, env.url)
  if (env.team) url.searchParams.set('teamId', env.team)
  const r = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(10_000), headers: { Authorization: `Bearer ${token}` } })
  return r.ok
}

/** Vercel. Endpoints and shapes follow the published @vercel/sdk, 1.28. */
export async function domainHost(): Promise<DomainHost | null> {
  const env = await access()
  if (!env) return null
  const call = async (method: string, path: string, body?: object) => {
    const url = new URL(path, env.url)
    if (env.team) url.searchParams.set('teamId', env.team)
    const response = await fetch(url, { method, cache: 'no-store', signal: AbortSignal.timeout(10_000), headers: { Authorization: `Bearer ${env.token}`, ...(body && { 'Content-Type': 'application/json' }) }, body: body && JSON.stringify(body) })
    const json: unknown = await response.json().catch(() => null)
    return { status: response.status, ok: response.ok, json, code: failure.safeParse(json).data?.error.code ?? '' }
  }
  const surprise = (what: string, r: { status: number; code: string }) => new Error(`Hosting provider: ${what} answered ${r.status} ${r.code}`)
  const readDns = async (host: string) => {
    const c = await call('GET', `/v6/domains/${host}/config`)
    if (!c.ok) throw surprise('checking DNS', c)
    return config.parse(c.json)
  }
  const best = <T,>(list: { rank: number; value: T }[]) => list.toSorted((a, b) => a.rank - b.rank)[0]?.value
  const project = `projects/${encodeURIComponent(env.project)}/domains`

  return {
    async add(host) {
      const r = await call('POST', `/v10/${project}`, { name: host })
      if (r.ok) return { ok: true, apex: projectDomain.parse(r.json).apexName }
      // Already ours: asking twice is not a problem.
      const now = await call('GET', `/v9/${project}/${host}`)
      if (now.ok) return { ok: true, apex: projectDomain.parse(now.json).apexName }
      if (r.status === 409 || r.status === 403) return { ok: false, reason: 'taken' }
      if (r.status === 400) return { ok: false, reason: 'invalid' }
      throw surprise('adding a domain', r)
    },
    async check(host) {
      let r = await call('GET', `/v9/${project}/${host}`)
      if (!r.ok) throw surprise('reading a domain', r)
      const before = projectDomain.parse(r.json)
      if (!before.verified) {
        // Refuses until the TXT record is there, which is an answer and not a fault.
        const v = await call('POST', `/v9/${project}/${host}/verify`)
        if (v.ok) r = await call('GET', `/v9/${project}/${host}`)
      }
      const d = r.ok ? projectDomain.parse(r.json) : before
      const dns = await readDns(host)
      const records: DnsRecord[] = (d.verified ? [] : (d.verification ?? [])).map((v) => ({ type: v.type, name: recordName(v.domain, d.apexName), value: v.value }))
      const cname = best(dns.recommendedCNAME)
      if (host === d.apexName) for (const ip of best(dns.recommendedIPv4) ?? []) records.push({ type: 'A', name: '@', value: ip })
      else if (cname) records.push({ type: 'CNAME', name: recordName(host, d.apexName), value: cname })
      const misconfigured = dns.misconfigured
      return { apex: d.apexName, verified: d.verified, misconfigured, records, serving: d.verified && !misconfigured && (env.isTest || (await answers(host))) }
    },
    async dns(host) {
      const dns = await readDns(host)
      return { ok: !dns.misconfigured, cname: best(dns.recommendedCNAME) ?? null }
    },
    async remove(host) {
      const r = await call('DELETE', `/v9/${project}/${host}`)
      if (!r.ok && r.status !== 404) throw surprise('removing a domain', r)
    },
  }
}

/** The certificate can take a few minutes after DNS is right, so "live" waits until the address really opens over https. */
async function answers(host: string): Promise<boolean> {
  try {
    const r = await fetch(`https://${host}/robots.txt`, { redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(6000) })
    return r.status > 0 && r.status < 500
  } catch {
    return false
  }
}
