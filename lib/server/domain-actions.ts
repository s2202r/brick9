'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { domainStatus, readDomain, twinOf } from '@/lib/domain/domains'
import { staffAction, type Staff } from './access'
import { connectAddress } from './broker-address'
import { originOf, platformHost } from './env'
import { domainHost, type DomainHost } from './hosting'
import { allowed } from './limits'
import { dbFail, done, fail, type ActionState } from './result'
import { requestHost } from './site'
import { serviceClient } from './supabase'

const refresh = () => revalidatePath('/', 'layout')

type Begun = { problem: NonNullable<ActionState> } | { problem?: undefined; staff: Staff; provider: DomainHost; host: string | null }
async function begin(form: FormData): Promise<Begun> {
  const staff = await staffAction(['owner'])
  if (!staff) return { problem: await fail('error.not_allowed') }
  const provider = await domainHost()
  if (!provider) return { problem: await fail('domain.notSetUp') }
  if (!(await allowed('domain', staff.site.tenantId, 60, 3600))) return { problem: await fail('login.tooMany') }
  return { staff, provider, host: readDomain(String(form.get('host') ?? '')) }
}

/** The tenant's own row for this hostname, read with the owner's session, so nobody can act on another tenant's domain. */
async function ownDomain(staff: Staff, host: string | null) {
  if (!host) return null
  const { data } = await staff.db.from('tenant_domains').select('hostname, status, kind').eq('tenant_id', staff.site.tenantId).eq('hostname', host).eq('kind', 'custom').maybeSingle()
  return data
}

async function record(staff: Staff, provider: DomainHost, row: { hostname: string; status: 'waiting_dns' | 'verified' | 'live' | 'error' }) {
  const report = await provider.check(row.hostname)
  const { status, error } = domainStatus(row.status, report)
  const saved = await serviceClient().rpc('set_domain_status', { p_tenant: staff.site.tenantId, p_host: row.hostname, p_status: status, p_error: error as string, p_records: report.records })
  if (saved.error) throw new Error(saved.error.message)
  return report
}

/** Connects the address and, for example.in or www.example.in, its other half too. */
export async function connectDomain(_: ActionState, form: FormData): Promise<ActionState> {
  const b = await begin(form)
  if (b.problem) return b.problem
  const { staff, provider, host } = b
  const base = platformHost()
  if (!host || !base || host === base || host.endsWith(`.${base}`) || host.endsWith('.vercel.app')) return fail('error.domain_invalid')
  const p_tenant = staff.site.tenantId
  // Our own record first: it refuses a name another tenant holds, before anybody else is asked.
  const known = await ownDomain(staff, host)
  if (!known) {
    const { error } = await staff.db.rpc('claim_domain', { p_tenant, p_host: host })
    if (error) return dbFail(error)
  }
  const undo = (name: string) => staff.db.rpc('remove_domain', { p_tenant, p_host: name })
  try {
    const added = await provider.add(host)
    if (!added.ok) {
      if (!known) await undo(host)
      return fail(added.reason === 'taken' ? 'error.domain_taken' : 'error.domain_invalid')
    }
    await record(staff, provider, { hostname: host, status: known?.status ?? 'waiting_dns' })
    const twin = twinOf(host, added.apex)
    if (twin && !(await ownDomain(staff, twin))) {
      const claimed = await staff.db.rpc('claim_domain', { p_tenant, p_host: twin })
      if (!claimed.error) {
        const second = await provider.add(twin)
        if (second.ok) await record(staff, provider, { hostname: twin, status: 'waiting_dns' })
        else await undo(twin)
      }
    }
  } catch (error) {
    console.error(error)
    refresh()
    return fail('domain.noAnswer')
  }
  refresh()
  return done('domain.added')
}

export async function checkDomain(_: ActionState, form: FormData): Promise<ActionState> {
  const b = await begin(form)
  if (b.problem) return b.problem
  const row = await ownDomain(b.staff, b.host)
  if (!row) return fail('error.not_found')
  try {
    const report = await record(b.staff, b.provider, row)
    refresh()
    return done(report.serving ? 'domain.nowLive' : report.verified && !report.misconfigured ? 'domain.almost' : 'domain.stillWaiting')
  } catch (error) {
    console.error(error)
    return fail('domain.noAnswer')
  }
}

export async function makePrimary(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await staffAction(['owner'])
  const host = z.string().max(253).safeParse(form.get('host'))
  if (!staff || !host.success) return fail('error.not_allowed')
  const { error } = await staff.db.rpc('make_domain_primary', { p_tenant: staff.site.tenantId, p_host: host.data })
  if (error) return dbFail(error)
  refresh()
  return done('common.saved')
}

export async function removeDomain(_: ActionState, form: FormData): Promise<ActionState> {
  const b = await begin(form)
  if (b.problem) return b.problem
  const row = await ownDomain(b.staff, b.host)
  if (!row) return fail('error.not_found')
  // Removing the address they are using would lock them out in the middle of the work.
  if (row.hostname === (await requestHost())) return fail('domain.usingIt')
  try {
    await b.provider.remove(row.hostname)
  } catch (error) {
    console.error(error)
    return fail('domain.noAnswer')
  }
  const { error } = await b.staff.db.rpc('remove_domain', { p_tenant: b.staff.site.tenantId, p_host: row.hostname })
  if (error) return dbFail(error)
  refresh()
  return done('domain.removed')
}

/** From the older free address to one under the platform's own domain. The old address goes on as before until the new one really opens. */
export async function moveAddress(_: ActionState, form: FormData): Promise<ActionState> {
  const b = await begin(form)
  if (b.problem) return b.problem
  const p_tenant = b.staff.site.tenantId
  const { data: host, error } = await b.staff.db.rpc('prepare_address_move', { p_tenant })
  if (error) return dbFail(error)
  if (!(await connectAddress(p_tenant, host))) return fail('domain.moveLater')
  try { if (!(await b.provider.check(host)).serving) return fail('domain.moveSoon') } catch (failure) {
    console.error(failure)
    return fail('domain.noAnswer')
  }
  const done = await serviceClient().rpc('finish_address_move', { p_tenant, p_host: host })
  if (done.error) return dbFail(done.error)
  refresh()
  redirect(`${originOf(host)}/app/settings/domain`)
}
