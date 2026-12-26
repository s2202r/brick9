import { createHash, createHmac, randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { expect, test, type APIRequestContext } from '@playwright/test'
import { A, addLead, B, get, login, open, PLATFORM } from './helpers'

process.loadEnvFile('.env.local')
/** Only to prepare and inspect the local sample database. */
const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } })
const HOOKS = 'http://localhost:3100/api/hooks'
const TENANTS = { [A]: '50000000-0000-4000-8000-00000000000a', [B]: '50000000-0000-4000-8000-00000000000b' }
const day = (days: number) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(Date.now() + days * 86_400_000)

/** A visit booked on the website, made without the website. */
async function book(origin: typeof A | typeof B, phone: string, name: string) {
  const tenant = TENANTS[origin]!
  const slot = await db.from('visit_slots').insert({ tenant_id: tenant, starts_at: '04:30', ends_at: '04:45', capacity: 1, is_active: true }).select('id').single()
  const plot = await db.from('plots').select('id').eq('tenant_id', tenant).eq('status', 'published').limit(1).single()
  const { data, error } = await db.rpc('book_visit', { p_tenant: tenant, p_host: new URL(origin).hostname, p_phone: phone, p_name: name, p_date: day(1), p_slot: slot.data!.id, p_mode: 'on_site', p_plots: [plot.data!.id], p_outside_state: null,
    p_token_hash: createHash('sha256').update(randomUUID()).digest('hex'), p_shown_text: 'shown', p_wording_version: '1', p_consent: 'consent', p_device: randomUUID(), p_staff_session: false })
  expect(error).toBeNull()
  await db.from('visit_slots').update({ is_active: false }).eq('id', slot.data!.id)
  return data as string
}
const callSender = (request: APIRequestContext) => request.post(`${HOOKS}/send-messages`, { headers: { authorization: 'Bearer test-job' } })
const outbox = async (visit: string) => (await db.from('message_outbox').select('id, kind, status, error_code, attempts').eq('visit_id', visit).eq('channel', 'whatsapp').order('created_at')).data!
type Sent = { to?: string; from?: string; push?: string; signed?: boolean; encoding?: string; template: { name: string; language: { code: string }; components: { parameters: { text: string }[] }[] } }
const sentTo = async (request: APIRequestContext, phone: string) => ((await (await request.get('http://localhost:3102/log')).json()) as Sent[]).filter((m) => m.to === phone.replace('+', ''))
const report = (request: APIRequestContext, value: object, secret = 'test-app') => {
  const data = JSON.stringify({ object: 'whatsapp_business_account', entry: [{ id: '1', changes: [{ field: 'messages', value: { messaging_product: 'whatsapp', metadata: { phone_number_id: '555000111', display_phone_number: '1' }, ...value } }] }] })
  return request.post(`${HOOKS}/whatsapp`, { data, headers: { 'content-type': 'application/json', 'x-hub-signature-256': `sha256=${createHmac('sha256', secret).update(data).digest('hex')}` } })
}

test('WhatsApp: one message each, whatever goes wrong', async ({ browser, request }) => {
  test.setTimeout(90_000)
  const admin = await open(browser, 'admin')
  await admin.goto(`${PLATFORM}/admin/messages`)
  await admin.getByRole('button', { name: 'Badlein: Udaharan Bhoomi' }).click()
  await admin.getByLabel('Phone number ID').fill('555000111')
  await admin.getByLabel('Phone number buyers see').fill('9000000021')
  await admin.getByRole('button', { name: 'Save karein' }).click()
  await expect(admin.getByRole('dialog')).toHaveCount(0)

  const phones = { fine: '+919840000001', lost: '+919840000012', slow: '+919840000003', none: '+919840000004' }
  const visits = { fine: await book(B, phones.fine, 'Fine Buyer'), lost: await book(B, phones.lost, 'Lost Buyer'), slow: await book(B, phones.slow, 'Slow Buyer'), none: await book(B, phones.none, 'None Buyer') }
  expect((await request.post(`${HOOKS}/send-messages`)).status()).toBe(401)
  // Five senders at once.
  for (const r of await Promise.all(Array.from({ length: 5 }, () => callSender(request)))) expect(r.ok()).toBe(true)
  await expect.poll(async () => (await outbox(visits.fine))[0]?.status).toBe('sent')
  await expect.poll(async () => (await outbox(visits.lost))[0]?.status).toBe('unsure')
  await expect.poll(async () => (await outbox(visits.none))[0]?.status).toBe('failed')
  // "Slow down" is certainly not sent, so it waits and goes again; nothing else does.
  await expect.poll(async () => (await outbox(visits.slow))[0]).toMatchObject({ status: 'queued', attempts: 1 })
  await db.from('message_outbox').update({ send_after: new Date(0).toISOString() }).eq('visit_id', visits.slow)
  await callSender(request)
  await expect.poll(async () => (await outbox(visits.slow))[0]).toMatchObject({ status: 'sent', attempts: 2 })
  await callSender(request)
  for (const phone of [phones.fine, phones.lost, phones.slow]) expect(await sentTo(request, phone), phone).toHaveLength(1)

  // The message itself, and its link.
  const [message] = await sentTo(request, phones.fine)
  expect([message!.from, message!.template.name, message!.template.language.code]).toEqual(['555000111', 'visit_booked', 'hi'])
  const values = message!.template.components[0]!.parameters.map((p) => p.text)
  expect(values.slice(0, 2)).toEqual(['Fine Buyer', 'Udaharan Bhoomi'])
  expect(values[4]).toMatch(/^http:\/\/udaharan\.localhost:3100\/my-visit\//)
  const buyer = await (await browser.newContext()).newPage()
  await buyer.goto(values[4]!)
  await expect(buyer.getByText('4:30 am – 4:45 am')).toBeVisible()

  // Reports: only signed ones count, and a late "sent" never takes "read" back.
  const [fine] = await outbox(visits.fine)
  const status = (s: string) => ({ statuses: [{ id: `wamid.${fine!.id}`, status: s, timestamp: '1', recipient_id: '1', biz_opaque_callback_data: fine!.id }] })
  expect((await report(request, status('read'), 'wrong')).status()).toBe(401)
  expect((await outbox(visits.fine))[0]!.status).toBe('sent')
  for (const s of ['read', 'delivered', 'sent']) expect((await report(request, status(s))).status()).toBe(200)
  expect((await outbox(visits.fine))[0]!.status).toBe('read')
  expect((await request.get(`${HOOKS}/whatsapp?hub.mode=subscribe&hub.verify_token=test-verify&hub.challenge=42`)).ok()).toBe(true)
  expect((await request.get(`${HOOKS}/whatsapp?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=42`)).status()).toBe(403)

  // The owner decides about the one in doubt.
  const owner = await open(browser, 'partner')
  await owner.goto(`${B}/app/settings/messages`)
  await expect(owner.getByText('Is number par WhatsApp nahi mila')).toBeVisible()
  owner.on('dialog', (d) => void d.accept())
  await owner.getByRole('button', { name: /^Rehne dein:.*None Buyer/ }).click()
  await expect(owner.getByRole('button', { name: /None Buyer/ })).toHaveCount(0)
  await owner.getByRole('button', { name: /^Dobara bhejein:.*Lost Buyer/ }).click()
  await expect.poll(async () => (await sentTo(request, phones.lost)).length).toBe(2)

  // "Stop" stops everything after it.
  expect((await report(request, { messages: [{ from: phones.fine.slice(1), id: 'wamid.in', timestamp: '1', type: 'text', text: { body: 'STOP' } }] })).status()).toBe(200)
  const { data: v } = await db.from('visits').select('lead_id').eq('id', visits.fine).single()
  await owner.goto(`${B}/app/leads/${v!.lead_id}`)
  await expect(owner.getByText('Is buyer ne messages band karwaye hain.').first()).toBeVisible()
  await db.from('visits').update({ status: 'cancelled' }).eq('id', visits.fine)
  await callSender(request)
  expect(await sentTo(request, phones.fine)).toHaveLength(1)
})

test('a notification reaches the phone once, and a phone that is gone is forgotten', async ({ request }) => {
  const member = '60000000-0000-4000-8000-000000000012'
  const phone = (name: string) => ({ tenant_id: TENANTS[A], membership_id: member, endpoint: `http://localhost:3102/push/${name}`, p256dh: 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM', auth: 'tBHItJI5svbpez7KI4CCXg' })
  expect((await db.from('push_subscriptions').insert([phone('here'), phone('gone')])).error).toBeNull()
  await book(A, '+919840000021', 'Push Buyer')
  await Promise.all(Array.from({ length: 4 }, () => callSender(request)))
  const log = async () => ((await (await request.get('http://localhost:3102/log')).json()) as Sent[]).filter((m) => m.push)
  const mine = async () => (await db.from('message_outbox').select('status, kind, leads!inner(name)').eq('channel', 'push').eq('leads.name', 'Push Buyer')).data!
  await expect.poll(async () => (await mine()).map((m) => m.status).sort()).toEqual(['failed', 'sent'])
  const all = (await db.from('message_outbox').select('id').eq('channel', 'push').eq('status', 'sent')).data!
  await expect.poll(async () => (await log()).filter((m) => m.push === '/push/here').length).toBe(all.length)
  expect((await log())[0]).toMatchObject({ encoding: 'aes128gcm', signed: true })
  expect((await db.from('push_subscriptions').select('endpoint').eq('membership_id', member)).data).toEqual([{ endpoint: 'http://localhost:3102/push/here' }])
  await db.from('push_subscriptions').delete().eq('membership_id', member)
})

test('today opens without a network, a lead waits for one, and logging out clears the phone', async ({ browser }) => {
  test.setTimeout(120_000)
  const visit = await book(A, '+919840000031', 'Away Buyer')
  expect((await db.from('visits').update({ visit_date: day(0) }).eq('id', visit)).error).toBeNull()
  const context = await browser.newContext()
  const page = await context.newPage()
  await login(page, A, '9000000011')
  await expect(page.locator('h1')).toBeVisible()
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
  await page.waitForFunction(async () => localStorage.getItem('away-data')?.includes('Away Buyer') && (await caches.match('/app/offline')) !== undefined)

  // The form is open when the network goes.
  await addLead(page, '9840000032', 'Tunnel Buyer')
  await context.setOffline(true)
  await page.getByRole('button', { name: 'Lead save karein' }).click()
  await expect(page.getByText('Abhi register nahi hua').first()).toBeVisible()
  expect((await db.from('leads').select('id').eq('name', 'Tunnel Buyer')).data).toEqual([])

  // The app is opened again with no network at all.
  await page.goto(`${A}/app`)
  await expect(page).toHaveURL(`${A}/app/offline`)
  await expect(page.getByText('Away Buyer')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Phone karein' }).first()).toHaveAttribute('href', 'tel:+919840000031')
  await expect(page.getByText('Tunnel Buyer')).toBeVisible()
  await page.getByRole('button', { name: 'Lead jodein' }).click()
  await page.getByLabel('Buyer ka mobile number').fill('9840000033')
  await page.getByLabel('Buyer ka naam').fill('Second Buyer')
  await page.getByLabel('Kya dekhna hai').selectOption({ label: 'Kalyanpur, Dehradun' })
  await page.getByRole('dialog').getByRole('button', { name: 'Lead save karein' }).click()
  await page.keyboard.press('Escape')
  await expect(page.getByText('Second Buyer')).toBeVisible()

  // Both go out by themselves, at the server's time.
  const back = Date.now()
  await context.setOffline(false)
  await expect(page.getByRole('region', { name: 'Abhi register nahi hua' })).toHaveCount(0, { timeout: 20_000 })
  const leads = (await db.from('leads').select('name, created_at').in('name', ['Tunnel Buyer', 'Second Buyer'])).data!
  expect(leads).toHaveLength(2)
  for (const l of leads) expect(Date.parse(l.created_at)).toBeGreaterThan(back - 2000)

  await page.goto(`${A}/app/profile`)
  await page.getByRole('button', { name: 'Logout' }).click()
  await expect(page).toHaveURL(/\/app\/login/)
  expect(await page.evaluate(() => [localStorage.getItem('away-data'), localStorage.getItem('away-leads')])).toEqual([null, null])
  await context.setOffline(true)
  await page.goto(`${A}/app`)
  await expect(page.getByText('Is phone mein abhi kuch save nahi hai')).toBeVisible()
  await expect(page.locator('body')).not.toContainText('Away Buyer')
  expect(await page.evaluate(async () => (await Promise.all((await caches.keys()).map(async (k) => (await (await caches.open(k)).keys()).map((r) => new URL(r.url).pathname)))).flat().filter((p) => !p.startsWith('/_next/static/')))).toEqual(['/app/offline'])
})

test('a buyer asks for their details to go, and only an owner can do it', async ({ browser, request }) => {
  const visit = await book(A, '+919840000041', 'Gone Buyer')
  const page = await (await browser.newContext()).newPage()
  await page.goto(`${A}/privacy`)
  await page.getByRole('link', { name: 'Jaankari ki request bhejein' }).click()
  await page.getByText('Meri jaankari hata dein').click()
  await page.getByLabel('Mobile number').fill('9840000041')
  await page.getByLabel('Aapka naam').fill('Gone Buyer')
  await page.waitForTimeout(2100) // faster than this is taken for a script
  await page.getByRole('button', { name: 'Request bhejein' }).click()
  await expect(page.getByText('Request mil gayi')).toBeVisible()

  const manager = await open(browser, 'managerA')
  await manager.goto(`${A}/app/privacy-requests`)
  await expect(manager.locator('main')).not.toContainText('9840000041')
  const owner = await open(browser, 'ownerA')
  await owner.goto(`${A}/app/privacy-requests`)
  const id = (await db.from('privacy_requests').select('id').eq('phone', '+919840000041').single()).data!.id
  expect((await get(manager.request, `${A}/app/privacy-requests/${id}/export`)).status()).not.toBe(200)
  const file = await owner.evaluate(async (url) => { const r = await fetch(url); return [r.headers.get('content-disposition'), await r.text()] }, `/app/privacy-requests/${id}/export`)
  expect(file[0]).toContain('attachment')
  expect(file[1]).toContain('Gone Buyer')

  const card = owner.getByRole('listitem').filter({ hasText: 'Gone Buyer' })
  await card.getByRole('button', { name: 'Jaankari hatayein' }).click()
  await owner.getByRole('button', { name: 'Hamesha ke liye hatayein' }).click()
  await expect(owner.getByText('Pehle call karein, phir box par tick karein.')).toBeVisible()
  await owner.getByLabel('Maine is number par call karke pakka kar liya').check()
  await owner.getByRole('button', { name: 'Hamesha ke liye hatayein' }).click()
  await expect(owner.getByRole('dialog')).toHaveCount(0)
  await expect(owner.locator('main')).not.toContainText('Gone Buyer')
  const { data } = await db.from('visits').select('status, leads(name, erased_at)').eq('id', visit).single()
  expect(data).toMatchObject({ status: 'cancelled' })
  expect(JSON.stringify(data)).not.toContain('Gone Buyer')
  void request
})

test('reports are for the office only', async ({ browser }) => {
  const [owner, manager, agent] = await Promise.all(['ownerA', 'managerA', 'agentA'].map((who) => open(browser, who)))
  await owner!.goto(`${A}/app/reports`)
  await owner!.getByLabel('Kahan').selectOption({ label: 'Poora Dehradun' })
  await owner!.getByRole('button', { name: 'Dikhayein' }).click()
  await expect(owner!).toHaveURL(/place=/)
  await expect(owner!.getByText('Naye leads').first()).toBeVisible()
  await manager!.goto(`${A}/app/reports`)
  await expect(manager!.getByText('Naye leads').first()).toBeVisible()
  await agent!.goto(`${A}/app/reports`)
  await expect(agent!.getByText('Naye leads')).toHaveCount(0)
})
