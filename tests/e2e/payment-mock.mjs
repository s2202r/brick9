import { createServer } from 'node:http'

/* Answers like Razorpay's order API, in the shape of its Node package 2.9.9. It never takes money and never sends events; the tests sign and send those. */
const log = []
createServer(async (request, response) => {
  let text = ''
  for await (const part of request) text += part
  const send = (status, json) => { response.writeHead(status, { 'Content-Type': 'application/json' }); response.end(JSON.stringify(json)) }
  if (request.url === '/health') return send(200, {})
  if (request.url === '/log') return send(200, log)
  if (request.method !== 'POST' || request.url !== '/v1/orders') return send(404, { error: { code: 'BAD_REQUEST_ERROR' } })
  if (request.headers.authorization !== `Basic ${Buffer.from('rzp_test_mock:mock-secret').toString('base64')}`) return send(401, { error: { code: 'BAD_REQUEST_ERROR' } })
  const body = JSON.parse(text)
  if (!Number.isInteger(body.amount) || body.amount < 100 || body.receipt.length > 40) return send(400, { error: { code: 'BAD_REQUEST_ERROR' } })
  const order = { id: `order_mock${Date.now()}${log.length}`, entity: 'order', amount: body.amount, amount_paid: 0, currency: body.currency, receipt: body.receipt, status: 'created' }
  log.push({ ...body, id: order.id })
  send(200, order)
}).listen(3103)
