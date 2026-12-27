'use server'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { domainStatus, readDomain, twinOf, type DomainStatus } from '@/lib/domain/domains'
import { isTenantAddress } from '@/lib/domain/host'
import { platformAdmin } from './access'
import { platformHost } from './env'
import { domainHost, type DomainHost } from './hosting'
import { anyNameWorks } from './dealer-address'
import { allowed } from './limits'
import { dbFail, done, fail, type ActionState } from './result'
import { requestHost } from './site'
import { serviceClient } from './supabase'

const refresh = () => revalidatePath('/', 'layout')
type Admin = NonNullable<Awaited<ReturnType<typeof platformAdmin>>>

export async function savePlatformName(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await platformAdmin()
  if (!admin) return fail('error.not_allowed')
  const name = z.string().trim().min(1).max(60).safeParse(form.get('name'))
  if (!name.success) return fail('error.bad_value')
  const { error } = await admin.db.rpc('save_platform_name', { p_name: name.data })
  if (error) return dbFail(error)
  refresh()
  return done('common.saved')
}

type Begun = { problem: NonNullable<ActionState> } | { problem?: undefined; admin: Admin; provider: DomainHost; host: string | null }
async function begin(form: FormData): Promise<Begun> {
  const admin = await platformAdmin()
  if (!admin) return { problem: await fail('error.not_allowed') }
  const provider = await domainHost()
  if (!provider) return { problem: await fail('admin.noHosting') }
  if (!(await allowed('domain', 'platform', 60, 3600))) return { problem: await fail('login.tooMany') }
  return { admin, provider, host: readDomain(String(form.get('host') ?? '')) }
}

async function known(admin: Admin, host: string | null) {
  if (!host) return null
  return (await admin.db.from('platform_domains').select('hostname, status').eq('hostname', host).maybeSingle()).data
}

async function record(provider: DomainHost, host: string, before: DomainStatus) {
  const report = await provider.check(host)
  const { status, error } = domainStatus(before, report)
  const saved = await serviceClient().rpc('set_platform_domain_status', { p_host: host, p_status: status, p_error: error as string, p_records: report.records })
  if (saved.error) throw new Error(saved.error.message)
  return report
}

/** Connects the address and, for example.in or www.example.in, its other half too. It becomes the main one only when the admin says so. */
export async function connectPlatformDomain(_: ActionState, form: FormData): Promise<ActionState> {
  const b = await begin(form)
  if (b.problem) return b.problem
  const { admin, provider, host } = b
  const base = platformHost()
  // Names of the shape that dealers' free addresses have must stay free for dealers.
  if (!host || !base || host === base || isTenantAddress(host, base)) return fail('error.domain_invalid')
  const before = await known(admin, host)
  if (!before) {
    const { error } = await admin.db.rpc('claim_platform_domain', { p_host: host })
    if (error) return dbFail(error)
  }
  const undo = (name: string) => admin.db.rpc('remove_platform_domain', { p_host: name })
  try {
    const added = await provider.add(host)
    if (!added.ok) {
      if (!before) await undo(host)
      return fail(added.reason === 'taken' ? 'error.domain_taken' : 'error.domain_invalid')
    }
    await record(provider, host, before?.status ?? 'waiting_dns')
    const twin = host.endsWith('.vercel.app') ? null : twinOf(host, added.apex)
    if (twin && !(await known(admin, twin)) && !(await admin.db.rpc('claim_platform_domain', { p_host: twin })).error) {
      if ((await provider.add(twin)).ok) await record(provider, twin, 'waiting_dns')
      else await undo(twin)
    }
  } catch (error) {
    console.error(error)
    refresh()
    return fail('domain.noAnswer')
  }
  refresh()
  return done('admin.domainAdded')
}

export async function checkPlatformDomain(_: ActionState, form: FormData): Promise<ActionState> {
  const b = await begin(form)
  if (b.problem) return b.problem
  const row = await known(b.admin, b.host)
  if (!row) return fail('error.not_found')
  try {
    const report = await record(b.provider, row.hostname, row.status)
    refresh()
    return done(report.serving ? 'domain.nowLive' : report.verified && !report.misconfigured ? 'domain.almost' : 'domain.stillWaiting')
  } catch (error) {
    console.error(error)
    return fail('domain.noAnswer')
  }
}

/** An empty host goes back to the server's first address. */
export async function makePlatformMain(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await platformAdmin()
  const host = z.string().max(253).safeParse(form.get('host'))
  if (!admin || !host.success) return fail('error.not_allowed')
  // Null means "none", which the generated type cannot express.
  const { error } = await admin.db.rpc('make_platform_main', { p_host: (host.data || null) as string })
  if (error) return dbFail(error)
  refresh()
  return done('common.saved')
}

export async function removePlatformDomain(_: ActionState, form: FormData): Promise<ActionState> {
  const b = await begin(form)
  if (b.problem) return b.problem
  const row = await known(b.admin, b.host)
  if (!row) return fail('error.not_found')
  // Removing the address they are using would lock them out in the middle of the work.
  if (row.hostname === (await requestHost())) return fail('domain.usingIt')
  try { await b.provider.remove(row.hostname) } catch (error) {
    console.error(error)
    return fail('domain.noAnswer')
  }
  const { error } = await b.admin.db.rpc('remove_platform_domain', { p_host: row.hostname })
  if (error) return dbFail(error)
  refresh()
  return done('domain.removed')
}

/** New dealers get name.example.in from now on, once the DNS line for every name under the domain is there. Until then the line is shown. */
export async function giveDealerAddresses(_: ActionState, form: FormData): Promise<ActionState> {
  const b = await begin(form)
  if (b.problem) return b.problem
  const row = await known(b.admin, b.host)
  if (!row) return fail('error.not_found')
  try {
    const { ok, record: line } = await anyNameWorks(b.provider, row.hostname)
    const { error } = await b.admin.db.rpc('set_broker_domain', { p_host: row.hostname, p_on: ok, p_record: line })
    if (error) return dbFail(error)
    refresh()
    return ok ? done('admin.dealersOn') : fail('admin.dealersDns')
  } catch (error) {
    console.error(error)
    return fail('domain.noAnswer')
  }
}

export async function stopDealerAddresses(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await platformAdmin()
  const host = z.string().max(253).safeParse(form.get('host'))
  if (!admin || !host.success) return fail('error.not_allowed')
  const { error } = await admin.db.rpc('set_broker_domain', { p_host: host.data, p_on: false, p_record: null })
  if (error) return dbFail(error)
  refresh()
  return done('common.saved')
}
