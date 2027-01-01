import { cleanHost } from '@/lib/domain/host'
import { platformHost } from '@/lib/server/env'
import { domainHost } from '@/lib/server/hosting'
import { serviceClient } from '@/lib/server/supabase'

/** Our own web server (Caddy, `on_demand_tls`) asks here before it gets a certificate. Only 200 means yes, so a stranger who points names at the server gets none. */
export async function GET(request: Request) {
  const host = cleanHost(new URL(request.url).searchParams.get('domain'))
  const answer = (yes: boolean) => new Response(null, { status: yes ? 200 : 404, headers: { 'Cache-Control': 'no-store' } })
  if (!host) return answer(false)
  if (host === platformHost()) return answer(true)
  const { data, error } = await serviceClient().rpc('certificate_host', { p_host: host })
  if (error) throw new Error(error.message)
  // A claimed name whose owner has just set the DNS. Asking for it too early would use up the certificate authority's patience.
  return answer(data === 'open' || (data === 'waiting' && !!(await (await domainHost())?.dns(host))?.ok))
}
