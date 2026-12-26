import { createServer } from 'node:http'

/* Stands in for WhatsApp and for a push service. The buyer's number decides the story:
   ...1 is taken, ...2 is taken but the answer is lost, ...3 is "slow down" once, ...4 has no WhatsApp. */
const log = []
const slowed = new Set()
createServer(async (request, response) => {
  const parts = []
  for await (const part of request) parts.push(part)
  const text = Buffer.concat(parts).toString()
  const send = (status, json) => { response.writeHead(status, { 'Content-Type': 'application/json' }); response.end(JSON.stringify(json)) }
  if (request.url === '/health') return send(200, {})
  if (request.url === '/log') return send(200, log)
  if (request.url.startsWith('/push/')) {
    log.push({ push: request.url, encoding: request.headers['content-encoding'], signed: /^vapid t=/.test(request.headers.authorization ?? '') })
    return send(request.url.includes('gone') ? 410 : 201, {})
  }
  const body = JSON.parse(text)
  if (request.headers.authorization !== 'Bearer test') return send(401, { error: { code: 190 } })
  const last = body.to.slice(-1)
  if (last === '3' && !slowed.has(body.to)) { slowed.add(body.to); return send(429, { error: { code: 130429 } }) }
  if (last === '4') return send(400, { error: { code: 131026 } })
  log.push({ from: request.url.split('/')[1], ...body })
  if (last === '2') return request.socket.destroy()
  // Slow enough for a second sender to come along meanwhile.
  setTimeout(() => send(200, { messaging_product: 'whatsapp', contacts: [], messages: [{ id: `wamid.${body.biz_opaque_callback_data}` }] }), 300)
}).listen(3102)
