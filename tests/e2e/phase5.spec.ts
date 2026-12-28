import { execFileSync } from 'node:child_process'
import { createHmac, randomUUID } from 'node:crypto'
import AxeBuilder from '@axe-core/playwright'
import { createClient } from '@supabase/supabase-js'
import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { A, addArea, addCity, addLead, get, login, open, PLATFORM, publishPlot } from './helpers'

process.loadEnvFile('.env.local')
/** Only to prepare and inspect the local sample database. */
const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } })
const PHONE = '9000000032'
const SITE = 'http://naya-udaharan.localhost:3100'
const OWN = 'www.naya-udaharan.example'

type Event = { kind?: string; order: string; payment: string; amount: number; id?: string; secret?: string }
/** The signed message that Razorpay would send. */
const hook = (request: APIRequestContext, { kind = 'payment.captured', order, payment, amount, id = randomUUID(), secret = 'mock-hook' }: Event) => {
  const data = JSON.stringify({ entity: 'event', event: kind, payload: { payment: { entity: { id: payment, order_id: order, amount, currency: 'INR', email: 'payer@example.com', contact: '+910000000000' } } } })
  return request.post('http://localhost:3100/api/hooks/razorpay', { data, headers: { 'content-type': 'application/json', 'x-razorpay-event-id': id, 'x-razorpay-signature': createHmac('sha256', secret).update(data).digest('hex') } })
}
const balance = async (tenant: string) => (await db.from('credit_ledger').select('delta').eq('tenant_id', tenant)).data!.reduce((n, l) => n + l.delta, 0)
/** Razorpay's payment screen, without Razorpay. It remembers what it was opened with. */
const fakeScreen = (page: Page) => page.route('https://checkout.razorpay.com/**', (r) => r.fulfill({ contentType: 'text/javascript', body: 'window.Razorpay=class{constructor(o){window.__pay=o}open(){window.__opened=true}}' }))
const opened = async (page: Page) => {
  await page.waitForFunction('window.__opened')
  return page.evaluate(() => { const o = (window as unknown as { __pay: { order_id: string; amount: number; key: string } }).__pay; return { order: o.order_id, amount: o.amount, key: o.key } })
}

test('from sign-up to an own domain, paying, suspension and taking everything along', async ({ browser, request }) => {
  test.setTimeout(240_000)
  const admin = await open(browser, 'admin')
  admin.on('dialog', (d) => void d.accept())
  await admin.goto(`${PLATFORM}/admin/credits`)
  await expect(admin.getByText('Buying is closed', { exact: false })).toBeVisible()
  // First without a GST number: saved, and nobody is told of any GST.
  for (const [label, value] of [['Price of one credit', '99.99'], ['Legal name', 'Sample Platform'], ['Address', 'Sample road, Sample town'], ['Invoice prefix', 'SMP']] as const) await admin.getByLabel(label).fill(value)
  // Another test may have saved a seller with a number already.
  await admin.getByRole('checkbox', { name: 'We have a GST number' }).uncheck()
  await expect(admin.getByLabel('GSTIN', { exact: true })).toHaveCount(0)
  await admin.getByRole('button', { name: 'Save karein' }).first().click()
  await expect(admin.getByText('Save ho gaya')).toBeVisible()
  const prices = await (await browser.newContext()).newPage()
  await prices.goto(`${PLATFORM}/pricing`)
  await expect(prices.getByText('₹99.99')).toBeVisible()
  await expect(prices.locator('main')).not.toContainText('GST')
  await admin.reload()
  await admin.getByRole('checkbox', { name: 'We have a GST number' }).check()
  for (const [label, value] of [['GST rate', '18'], ['GSTIN', '27AAPFU0939F1ZV'], ['SAC code', '998439']] as const) await admin.getByLabel(label, { exact: label === 'GSTIN' }).fill(value)
  await admin.getByRole('button', { name: 'Save karein' }).first().click()
  await expect(admin.getByText('Save ho gaya')).toBeVisible()

  // Sign-up, on the platform's own address.
  const context = await browser.newContext()
  const owner = await context.newPage()
  owner.on('dialog', (d) => void d.accept())
  await owner.goto(`${PLATFORM}/pricing`)
  await expect(owner.getByText('₹99.99')).toBeVisible()
  // Tried on the front page first: the name and the colour wait in the form after the login.
  await owner.goto(PLATFORM)
  await owner.getByLabel('Business ka naam').fill('Naya Udaharan')
  await owner.locator('input[name=try-colour]').nth(1).check({ force: true })
  await owner.getByRole('link', { name: 'Isi naam se shuru karein' }).click()
  await owner.getByLabel('Mobile number').fill(PHONE)
  await owner.waitForTimeout(2_100) // faster than this is not a person
  await owner.getByRole('button', { name: 'Code bhejein' }).click()
  await owner.getByLabel('6 ank ka code').fill('123456')
  await owner.getByRole('button', { name: 'Login karein' }).click()
  await owner.waitForURL(`${PLATFORM}/onboarding`)
  await expect(owner.getByLabel('Business ka naam')).toHaveValue('Naya Udaharan')
  await expect(owner.locator('input[name=accent]:checked')).toHaveValue('#1f6b4a')
  await expect(owner.getByText('naya-udaharan.localhost')).toBeVisible()
  await owner.getByLabel('Aapka naam').fill('Sample Owner')
  await owner.getByText('Mujhe niyam manzoor hain.', { exact: false }).click()
  await owner.getByLabel('Website ka address').fill('namuna')
  await owner.getByRole('button', { name: 'Business kholein' }).click()
  await expect(owner.getByText('Yeh address kisi aur ne le liya hai.', { exact: false })).toBeVisible()
  await expect(owner.getByLabel('Business ka naam')).toHaveValue('Naya Udaharan')
  await owner.getByLabel('Website ka address').fill('naya-udaharan')
  await owner.getByRole('button', { name: 'Business kholein' }).click()
  await expect(owner.getByRole('heading', { name: 'Aapki jagah taiyar hai' })).toBeVisible()
  await expect(owner.getByRole('link', { name: 'App kholein' })).toHaveAttribute('href', `${SITE}/app`)
  const { data: made } = await db.from('tenants').select('id, status').eq('slug', 'naya-udaharan').single()
  const tenant = made!.id as string
  expect(made!.status).toBe('onboarding')
  expect(await balance(tenant)).toBe(3)

  // The platform gives new dealers an address under its own domain. Those who have one keep it.
  await admin.goto(`${PLATFORM}/admin/address`)
  await expect(admin.getByText('dealer-name.localhost')).toBeVisible()
  await admin.getByLabel('Domain', { exact: true }).fill('www.dealer-home.example')
  await admin.getByRole('button', { name: 'Domain jodein' }).click()
  const dns = (host: string) => fetch('http://localhost:3101/dns-ready', { method: 'POST', body: JSON.stringify({ host }) })
  const part = (name: string) => admin.getByRole('main').getByRole('listitem').filter({ has: admin.getByRole('heading', { name, exact: true }) })
  await expect(part('www.dealer-home.example')).toBeVisible()
  await expect(part('dealer-name.dealer-home.example')).toHaveCount(0)
  await dns('www.dealer-home.example')
  await part('www.dealer-home.example').getByRole('button', { name: 'Abhi check karein' }).click()
  await part('dealer-name.dealer-home.example').getByRole('button', { name: 'Use for new dealers' }).click()
  await expect(admin.getByText('One DNS line is needed first.', { exact: false })).toBeVisible()
  await expect(part('dealer-name.dealer-home.example')).toContainText('abc.dns.example.')
  await dns('*.dealer-home.example')
  await part('dealer-name.dealer-home.example').getByRole('button', { name: 'Abhi check karein' }).click()
  await expect(part('dealer-name.dealer-home.example').getByText('In use')).toBeVisible()
  await owner.goto(`${PLATFORM}/onboarding?new`)
  await owner.getByLabel('Business ka naam').fill('Doosra Udaharan')
  await expect(owner.getByText('doosra-udaharan.dealer-home.example')).toBeVisible()
  await owner.getByLabel('Aapka naam').fill('Sample Owner')
  await owner.getByText('Mujhe niyam manzoor hain.', { exact: false }).click()
  await owner.getByRole('button', { name: 'Business kholein' }).click()
  await expect(owner.getByText('doosra-udaharan.dealer-home.example · Owner')).toBeVisible()
  await expect(owner.getByText('naya-udaharan.localhost · Owner')).toBeVisible()
  expect(await (await get(request, 'http://doosra-udaharan.dealer-home.example/')).text()).toContain('Doosra Udaharan')
  expect((await db.from('tenant_domains').select('error_code').eq('hostname', 'doosra-udaharan.dealer-home.example').single()).data).toEqual({ error_code: null })

  // Set-up on the new address.
  await owner.waitForTimeout(5_500) // one code per number every 5 seconds
  await login(owner, SITE, PHONE)
  await owner.goto(`${SITE}/app`)
  await expect(owner.getByRole('heading', { name: 'Website kholne ki taiyari' })).toBeVisible()
  await owner.getByRole('main').getByRole('link', { name: /Areas chunein/ }).click()
  await addCity(owner, 'Uttarakhand', 'Dehradun', 'Dehradun')
  await owner.goto(`${SITE}/app/settings/locations`)
  await addArea(owner, 'Dehradun', 'Kalyanpur')
  await publishPlot(owner, '150', '12000', '30.345678, 77.954321', SITE)
  expect(await balance(tenant)).toBe(2)
  await expect(owner.getByText(/tak live/)).toBeVisible()
  expect((await (await get(request, `${SITE}/plots`)).text())).toContain('150 gaj')
  const plotPage = owner.url()

  // Pausing and coming back costs nothing.
  await owner.getByRole('button', { name: 'Website se rokein' }).click()
  await expect(owner.getByText('Dobara live karna free hai.', { exact: false })).toBeVisible()
  await owner.getByRole('button', { name: 'Publish karein' }).click()
  await expect(owner.getByText('Live', { exact: true })).toBeVisible()
  expect(await balance(tenant)).toBe(2)

  // An older dealer moves to the platform's own domain. The old address then sends visitors on, with the page they wanted.
  const MOVED = 'naya-udaharan.dealer-home.example'
  await owner.route(`http://${MOVED}:3100/**`, (r) => r.fulfill({ body: 'new address' })) // the browser cannot look this name up
  await owner.goto(`${SITE}/app/settings/domain`)
  await expect(owner.getByText(MOVED)).toBeVisible()
  expect((await get(request, `${SITE}/plots`)).status()).toBe(200)
  await owner.getByRole('button', { name: 'Is address par jayein' }).click()
  await owner.waitForURL(`http://${MOVED}:3100/app/settings/domain`)
  expect(await (await get(request, `http://${MOVED}/plots`)).text()).toContain('150 gaj')
  await expect.poll(async () => { const r = await get(request, `${SITE}/plots`); return [r.status(), r.headers().location] }, { timeout: 20_000 }).toEqual([307, `http://${MOVED}:3100/plots`])
  // If the new address breaks, the old one answers again.
  await db.from('tenant_domains').update({ error_code: 'dns_missing' }).eq('hostname', MOVED)
  await expect.poll(async () => (await get(request, `${SITE}/plots`)).status(), { timeout: 20_000 }).toBe(200)
  await part('dealer-name.dealer-home.example').getByRole('button', { name: 'Use the first address again' }).click()
  await expect(admin.getByText('dealer-name.localhost')).toBeVisible()

  // Their own domain. Only DNS is somebody else's work.
  await owner.goto(`${SITE}/app/settings/domain`)
  await owner.getByLabel('Domain', { exact: true }).fill(OWN)
  await owner.getByRole('button', { name: 'Domain jodein' }).click()
  await expect(owner.getByText('Domain jud gaya.', { exact: false })).toBeVisible()
  await fetch('http://localhost:3101/dns-ready', { method: 'POST', body: JSON.stringify({ host: OWN }) })
  const www = owner.getByRole('main').getByRole('listitem').filter({ has: owner.getByRole('heading', { name: OWN, exact: true }) })
  await www.getByRole('button', { name: 'Abhi check karein' }).click()
  await expect(www.getByText('Chalu hai', { exact: true })).toBeVisible()
  // The first own domain becomes the main one by itself.
  await expect.poll(async () => (await get(request, `http://${OWN}/plots`)).status()).toBe(200)
  expect(await (await get(request, `http://${OWN}/plots`)).text()).toContain('150 gaj')
  expect((await db.from('tenants').select('status').eq('id', tenant).single()).data!.status).toBe('active')

  // Buying credits.
  await fakeScreen(owner)
  await owner.goto(`${SITE}/app/settings/credits`)
  await owner.getByRole('button', { name: 'Bill ki jaankari bharein' }).click()
  await owner.getByLabel('Pata').fill('Sample road, Dehradun')
  await owner.getByLabel('State').selectOption({ label: 'Uttarakhand' })
  await owner.getByLabel('GSTIN').fill('27AAPFU0939F1ZV')
  await owner.getByRole('button', { name: 'Save karein' }).click()
  await expect(owner.getByText('Yeh GSTIN sahi nahi hai', { exact: false })).toBeVisible() // another state's
  await owner.getByLabel('GSTIN').fill('')
  await owner.getByRole('button', { name: 'Save karein' }).click()
  await expect(owner.getByRole('dialog')).toHaveCount(0)
  await expect(owner.getByText('Test mode', { exact: false })).toBeVisible()
  await owner.getByLabel('Kitne credit').last().fill('3')
  await expect(owner.getByText('₹353.96')).toBeVisible()
  await owner.getByRole('button', { name: 'Payment karein' }).click()
  const pay = await opened(owner)
  expect([pay.amount, pay.key]).toEqual([35396, 'rzp_test_mock'])
  // Nothing personal went to the payment company.
  const orders = (await (await request.get('http://localhost:3103/log')).json()) as { id: string }[]
  expect(Object.keys(orders.find((o) => o.id === pay.order)!).sort()).toEqual(['amount', 'currency', 'id', 'payment', 'receipt'])
  // The browser saying "paid" adds nothing.
  await owner.evaluate(() => (window as unknown as { __pay: { handler: (x: object) => void } }).__pay.handler({ razorpay_payment_id: 'pay_made_up' }))
  await expect(owner.getByText('Bank se confirmation', { exact: false })).toBeVisible()
  expect(await balance(tenant)).toBe(2)
  const event = { order: pay.order, payment: 'pay_sample1', amount: 35396, id: 'evt_sample1' }
  expect((await hook(request, { ...event, secret: 'wrong' })).status()).toBe(401)
  expect(await balance(tenant)).toBe(2)
  // Late news of a failed first try, the payment twice at the same moment, once more, and the second kind of event.
  const answers = await Promise.all([hook(request, { ...event, kind: 'payment.failed', id: 'evt_fail', payment: 'pay_failed' }), hook(request, event), hook(request, event)])
  expect(answers.map((r) => r.status())).toEqual([200, 200, 200])
  for (const e of [event, { ...event, id: 'evt_sample2' }, { ...event, id: 'evt_sample3', kind: 'order.paid' }]) expect((await hook(request, e)).status()).toBe(200)
  expect(await balance(tenant)).toBe(5)
  await expect(owner.getByText('Credit jud gaye. Bill bhi ban gaya.')).toBeVisible()
  await owner.getByRole('link', { name: 'Bills', exact: true }).first().click()
  await owner.getByRole('link', { name: /^SMP\// }).click()
  await expect(owner.getByRole('heading', { name: 'Tax invoice' })).toBeVisible()
  for (const text of ['IGST 18%', '₹53.99', '₹353.96', 'Uttarakhand (05)', '27AAPFU0939F1ZV']) await expect(owner.getByText(text, { exact: false }).first()).toBeVisible()

  // Another payment for the same order, and a wrong amount, wait for a person.
  await hook(request, { ...event, id: 'evt_again', payment: 'pay_second' })
  expect(await balance(tenant)).toBe(5)
  await admin.goto(`${PLATFORM}/admin/payments`)
  const odd = admin.getByRole('listitem').filter({ hasText: 'pay_second' })
  await expect(odd).toContainText('Second payment for the same order')
  await odd.getByRole('button', { name: 'Done' }).click()
  await expect(odd).toHaveCount(0)

  // Bank transfer: proof first, credits only after the admin has looked.
  await admin.goto(`${PLATFORM}/admin/credits`)
  for (const [label, value] of [['Account holder', 'Sample Platform'], ['Bank and branch', 'Sample Bank'], ['Account number', '1234 5678 9012'], ['IFSC', 'abcd0123456'], ['UPI ID', 'sample@bank']] as const) await admin.getByLabel(label).fill(value)
  await admin.getByRole('button', { name: 'Save bank details' }).click()
  await expect(admin.getByText('Save ho gaya')).toBeVisible()
  await owner.goto(`${SITE}/app/settings/credits`)
  const bank = owner.locator('form', { has: owner.getByRole('button', { name: 'Proof bhejein' }) })
  await expect(bank.getByText('123456789012', { exact: true })).toBeVisible()
  await bank.getByLabel('Kitne credit').fill('2')
  await expect(bank.getByText('₹235.98')).toBeVisible()
  expect((await new AxeBuilder({ page: owner }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations.map((x) => x.id)).toEqual([])
  const sendProof = async (utr: string) => {
    await bank.getByLabel('UTR ya reference number').fill(utr)
    await bank.getByLabel('Payment ka screenshot ya receipt').setInputFiles({ name: 'receipt.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n%sample\n') })
    await expect(bank.getByText('1 file taiyaar')).toBeVisible()
    await bank.getByRole('button', { name: 'Proof bhejein' }).click()
  }
  await sendProof('utr sample 01')
  await expect(owner.getByText('Check ho raha hai')).toBeVisible()
  expect(await balance(tenant)).toBe(5)
  await sendProof('UTR-SAMPLE-01')
  await expect(bank.getByRole('alert')).toContainText('pehle istemal ho chuka hai')
  await admin.goto(`${PLATFORM}/admin/payments`)
  const asked = admin.getByRole('listitem').filter({ hasText: 'UTRSAMPLE01' })
  await expect(asked).toContainText('₹235.98')
  const proof = await admin.request.get(`${PLATFORM}${await asked.getByRole('link', { name: 'Open proof' }).getAttribute('href')}`)
  expect(await proof.text()).toContain('%PDF-1.4')
  expect((await owner.request.get(`${PLATFORM}${await asked.getByRole('link', { name: 'Open proof' }).getAttribute('href')}`)).status()).toBe(404)
  await asked.getByRole('button', { name: 'Approve' }).click()
  await expect(admin.getByRole('heading', { name: 'Answered bank transfers' })).toBeVisible()
  expect(await balance(tenant)).toBe(7)
  await owner.reload()
  await expect(owner.getByText('Credit jud gaye', { exact: true })).toBeVisible()

  // Suspension: the website closes, the team can read, the owner can take everything along.
  await admin.goto(`${PLATFORM}/admin/tenants`)
  await admin.getByRole('link', { name: /Naya Udaharan/ }).click()
  await admin.getByRole('button', { name: 'Suspend' }).click()
  await admin.getByRole('dialog').getByLabel('Reason').fill('Sample reason')
  await admin.getByRole('dialog').getByRole('button', { name: 'Suspend' }).click()
  await expect(admin.getByRole('button', { name: 'Lift suspension' })).toBeVisible()
  await expect.poll(async () => (await get(request, `http://${OWN}/plots`)).status(), { timeout: 20_000 }).toBe(503)
  const closed = await get(request, `http://${OWN}/`)
  expect(await closed.text()).not.toContain('150 gaj')
  expect(closed.headers()['x-robots-tag']).toContain('noindex')
  expect((await get(request, `http://${OWN}/privacy/request`)).status()).toBe(200)
  await owner.goto(plotPage)
  await expect(owner.getByText('Aapka account abhi band hai')).toBeVisible()
  await expect(owner.getByText('Wajah: Sample reason', { exact: false })).toBeVisible()
  await owner.getByRole('button', { name: 'Website se rokein' }).click()
  await expect(owner.getByText('Yeh account abhi band hai', { exact: false })).toBeVisible()
  await owner.goto(`${SITE}/app/export`)
  const download = owner.waitForEvent('download')
  await owner.getByRole('link', { name: 'Download karein' }).click()
  const file = await (await download).path()
  const inside = JSON.parse(execFileSync('python3', ['-I', '-c', 'import sys,zipfile,json;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;print(json.dumps([z.namelist(),z.read("plots.csv").decode("utf-8-sig")]))', file], { encoding: 'utf8' })) as [string[], string]
  expect(inside[0]).toEqual(expect.arrayContaining(['leads.csv', 'plots.csv', 'tables/invoices.csv', 'tables/credit_ledger.csv']))
  expect(inside[0].filter((n) => /^papers\/.+\.pdf$/.test(n))).toHaveLength(2)
  expect(inside[0]).not.toContain('missing-files.txt')
  expect(inside[1]).toContain('30.345678')
  await admin.getByRole('button', { name: 'Lift suspension' }).click()
  await expect(admin.getByRole('button', { name: 'Suspend' })).toBeVisible()
  await expect.poll(async () => (await get(request, `http://${OWN}/plots`)).status(), { timeout: 20_000 }).toBe(200)
})

test('two plots published at once with one credit: one goes live', async () => {
  const user = await db.auth.admin.createUser({ phone: '919000000961', phone_confirm: true, email: 'one-credit@example.com', email_confirm: true })
  const { error } = await db.rpc('create_tenant', { p_user: user.data.user!.id, p_person: 'Sample', p_name: 'Ek Credit', p_slug: 'ek-credit', p_accent: '#1f6b4a', p_contact: null, p_lang: 'hi-Latn', p_base_host: 'localhost', p_terms: '2026-12' })
  expect(error).toBeNull()
  const { data: t } = await db.from('tenants').select('id, memberships(id)').eq('slug', 'ek-credit').single()
  const tenant = t!.id as string
  await db.from('credit_ledger').insert({ tenant_id: tenant, kind: 'adjust', delta: -2, note: 'test' })
  // Ready plots, copied from a sample one.
  const source = await db.from('plots').select('*').eq('tenant_id', '50000000-0000-4000-8000-00000000000a').eq('status', 'published').limit(1).single()
  const from = source.data!.id
  const city = (await db.from('locations').select('parent_id').eq('id', source.data!.location_id).single()).data!.parent_id
  for (const location_id of [city, source.data!.location_id]) expect((await db.from('tenant_locations').insert({ tenant_id: tenant, location_id })).error).toBeNull()
  const papers = await db.from('plot_checks').select('*').eq('plot_id', from)
  const ids = [randomUUID(), randomUUID()]
  for (const [i, id] of ids.entries()) {
    const made = await db.from('plots').insert({ ...source.data!, id, tenant_id: tenant, code: `p-9${i}`, status: 'draft', published_at: null })
    expect(made.error).toBeNull()
    expect((await db.from('plot_locations').insert({ plot_id: id, tenant_id: tenant, lat: 30.1 + i / 100, lng: 77.9 })).error).toBeNull()
    expect((await db.from('plot_checks').insert(papers.data!.map((c) => ({ ...c, id: randomUUID(), plot_id: id, tenant_id: tenant, checked_by: user.data.user!.id })))).error).toBeNull()
  }
  const me = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false } })
  // Passwords are refused everywhere, so the token comes from an email code.
  const link = await db.auth.admin.generateLink({ type: 'magiclink', email: 'one-credit@example.com' })
  expect((await me.auth.verifyOtp({ type: 'email', token_hash: link.data.properties!.hashed_token })).error).toBeNull()
  // The owner's own token, straight at the database, as an attacker would.
  expect((await me.from('credit_ledger').insert({ tenant_id: tenant, kind: 'adjust', delta: 100, note: 'mine' })).error).not.toBeNull()
  const answers = await Promise.all(ids.map((id) => me.rpc('publish_plot', { p_tenant: tenant, p_plot: id })))
  expect(answers.map((a) => a.error?.message ?? 'ok').sort()).toEqual(['no_credits', 'ok'])
  expect(await balance(tenant)).toBe(0)
  expect((await db.from('plots').select('id').eq('tenant_id', tenant).eq('status', 'published')).data).toHaveLength(1)
  expect((await db.from('listing_periods').select('id').eq('tenant_id', tenant)).data).toHaveLength(1)
})

test('payments that arrive together get bill numbers in a row', async ({ request }) => {
  const tenant = '50000000-0000-4000-8000-00000000000b'
  const seller = { name: 'Sample', address: 'Sample road', gstin: '27AAPFU0939F1ZV', stateCode: '27', state: 'Maharashtra', sac: '998439' }
  await db.from('platform_settings').upsert([{ key: 'seller', value: seller }, { key: 'invoice_prefix', value: 'SMP' }], { onConflict: 'key', ignoreDuplicates: true })
  const member = (await db.from('memberships').select('id').eq('tenant_id', tenant).eq('role', 'owner').limit(1).single()).data!.id
  const orders = Array.from({ length: 6 }, (_, i) => `order_row${i}`)
  const made = await db.from('payments').insert(orders.map((order_id) => ({ tenant_id: tenant, created_by_membership_id: member, credits: 1, unit_price_paise: 1000, taxable_paise: 1000, gst_bps: 1800, igst_paise: 180, total_paise: 1180, buyer: { name: 'Sample', address: 'Sample road', state: 'Uttarakhand', stateCode: '05' }, order_id })))
  expect(made.error).toBeNull()
  const answers = await Promise.all(orders.map((order, i) => hook(request, { order, payment: `pay_row${i}`, amount: 1180 })))
  expect(answers.map((a) => a.status())).toEqual(orders.map(() => 200))
  const all = (await db.from('invoices').select('number')).data!.map((i) => Number(i.number.slice(-5))).sort((a, b) => a - b)
  expect(all).toEqual(all.map((_, i) => i + 1))
  expect(all.length).toBeGreaterThanOrEqual(6)
})

test('the platform sees counts, and set-up only while an owner allows it', async ({ browser }) => {
  const [owner, admin] = [await open(browser, 'ownerA'), await open(browser, 'admin')]
  await addLead(owner, '9000000951', 'Gupt Khareedar')
  await owner.getByRole('button', { name: 'Lead save karein' }).click()
  await expect(owner.getByRole('heading', { name: 'Gupt Khareedar' })).toBeVisible()
  const page = `${PLATFORM}/admin/tenants/50000000-0000-4000-8000-00000000000a`
  await admin.goto(`${page}?support`)
  await expect(admin.getByText('The owner has not allowed support to look.', { exact: false })).toBeVisible()

  await owner.goto(`${A}/app/settings/support-access`)
  await owner.getByLabel('Kis cheez mein madad chahiye').fill('Sample help')
  await owner.getByRole('button', { name: 'Dikhane ki ijazat dein' }).click()
  await expect(owner.getByRole('button', { name: 'Abhi band karein' })).toBeVisible()
  await admin.goto(page)
  await admin.getByRole('link', { name: 'Look at the set-up' }).click()
  await expect(admin.getByText('Sample help', { exact: false })).toBeVisible()
  await expect(admin.getByText(/P-102/)).toBeVisible()
  const [seen, points] = [await admin.content(), await db.from('plot_locations').select('lat, lng').eq('tenant_id', '50000000-0000-4000-8000-00000000000a')]
  for (const secret of ['Gupt', '9000000951', '951', ...points.data!.flatMap((p) => [String(p.lat), String(p.lng)])]) expect(seen.replace(/[0-9a-f-]{36}|v=\d+/g, '')).not.toContain(secret)
  await owner.reload()
  await expect(owner.getByText('Support ne setup dekha').first()).toBeVisible()
  await owner.getByRole('button', { name: 'Abhi band karein' }).click()
  await expect(owner.getByRole('button', { name: 'Dikhane ki ijazat dein' })).toBeVisible()
  await admin.goto(`${page}?support`)
  await expect(admin.getByText('The owner has not allowed support to look.', { exact: false })).toBeVisible()
})

test('a visitor reports a plot to the platform, and the dealer does not see it', async ({ browser }) => {
  const visitor = await (await browser.newContext()).newPage()
  await visitor.goto(`${A}/dehradun/bhauwala/100-gaj-p-102`)
  await visitor.getByRole('link', { name: 'Is property mein kuch galat hai?' }).click()
  await visitor.getByText('Property bik chuki hai').click()
  await visitor.getByLabel('Apne shabdon mein batayein').fill('Sample shikayat 77')
  await visitor.waitForTimeout(2_100)
  await visitor.getByRole('button', { name: 'Bhejein' }).click()
  await expect(visitor.getByText('Shikayat mil gayi')).toBeVisible()
  const admin = await open(browser, 'admin')
  await admin.goto(`${PLATFORM}/admin/abuse`)
  const report = admin.getByRole('listitem').filter({ hasText: 'Sample shikayat 77' })
  await expect(report).toContainText('P-102')
  await report.getByRole('button', { name: 'Close' }).click()
  await admin.getByLabel('What was done').fill('Called the dealer')
  await admin.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).last().click()
  await expect(report).toContainText('Called the dealer')
})

test('money pages are for the owner, platform pages for the platform', async ({ browser, request }) => {
  const manager = await open(browser, 'managerA')
  for (const path of ['settings/credits', 'settings/invoices', 'settings/support-access', 'export']) {
    await manager.goto(`${A}/app/${path}`)
    await expect(manager.getByRole('heading', { name: 'Yeh aapke liye nahi hai' })).toBeVisible()
  }
  expect((await manager.request.get(`${A}/app/export/file`).catch(() => null))?.status() ?? 404).toBe(404)
  for (const path of ['/signup', '/pricing', '/dealers', '/onboarding', '/closed']) expect((await get(request, A + path)).status(), path).toBe(404)
  expect((await get(request, `${PLATFORM}/`)).headers()['x-robots-tag']).toBeUndefined()
  for (const path of ['/admin/login', '/onboarding']) expect((await get(request, PLATFORM + path)).headers()['x-robots-tag']).toContain('noindex')
})
