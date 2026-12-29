import { createServer } from 'node:http'

/* Answers like Vercel's domain API, in the shapes of @vercel/sdk 1.28. The start of a name decides its story:
   taken- is held by someone else, held- needs a TXT record first, down- breaks. DNS is right once a test says so. */
const domains = new Map()
const dns = new Set()
const apexOf = (host) => host.split('.').slice(-2).join('.')
const show = (host) => ({ name: host, apexName: apexOf(host), projectId: 'test', verified: domains.get(host).verified, ...(!domains.get(host).verified && { verification: [{ type: 'TXT', domain: `_vercel.${apexOf(host)}`, value: `vc-domain-verify=${host},abc`, reason: 'pending_domain_verification' }] }) })

createServer(async (request, response) => {
  let text = ''
  for await (const part of request) text += part
  const body = text ? JSON.parse(text) : {}
  const send = (status, json) => { response.writeHead(status, { 'Content-Type': 'application/json' }); response.end(JSON.stringify(json)) }
  const path = new URL(request.url, 'http://x').pathname
  if (path === '/health') return send(200, {})
  if (path === '/dns-ready') { dns.add(body.host); return send(200, {}) }
  if (path === '/dns-broken') { dns.delete(body.host); return send(200, {}) }
  if (!['Bearer test', 'Bearer test-hosting-key'].includes(request.headers.authorization)) return send(403, { error: { code: 'forbidden' } })
  const host = path.match(/\/domains\/([^/]+)/)?.[1]
  if ((body.name ?? host)?.startsWith('down-')) return send(500, { error: { code: 'internal' } })
  if (request.method === 'POST' && path === '/v10/projects/test/domains') {
    if (body.name.startsWith('taken-')) return send(409, { error: { code: 'domain_already_in_use' } })
    if (domains.has(body.name)) return send(400, { error: { code: 'domain_already_exists' } })
    domains.set(body.name, { verified: !body.name.includes('held-') })
    return send(200, show(body.name))
  }
  // A key for one project sees only the names added to it.
  if (path === `/v6/domains/${host}/config` && !domains.has(host)) return send(404, { error: { code: 'not_found' } })
  if (path === `/v6/domains/${host}/config`) return send(200, { misconfigured: !dns.has(host) && !dns.has(host.replace(/^[^.]+/, '*')), configuredBy: null, acceptedChallenges: [], recommendedIPv4: [{ rank: 2, value: ['192.0.2.2'] }, { rank: 1, value: ['192.0.2.1'] }], recommendedCNAME: [{ rank: 1, value: 'abc.dns.example.' }] })
  if (path === '/v9/projects/test/domains') return send(200, { domains: [] })
  if (!domains.has(host)) return send(404, { error: { code: 'not_found' } })
  if (path === `/v9/projects/test/domains/${host}/verify`) {
    if (!dns.has(host)) return send(400, { error: { code: 'missing_txt_record' } })
    domains.get(host).verified = true
    return send(200, show(host))
  }
  if (path === `/v9/projects/test/domains/${host}`) {
    if (request.method === 'DELETE') { domains.delete(host); return send(200, {}) }
    return send(200, show(host))
  }
  send(404, { error: { code: 'not_found' } })
}).listen(3101)
