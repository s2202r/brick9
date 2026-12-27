import { createClient } from '@supabase/supabase-js'
import { expect, test, type Browser, type Page } from '@playwright/test'
import { A, addCity, addLead, B, fillPapers, get, open, PLATFORM, publishPlot } from './helpers'

process.loadEnvFile('.env.local')
/** Only to prepare and inspect the local sample database. */
const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } })
const TENANT_A = '50000000-0000-4000-8000-00000000000a'
const visitor = async (browser: Browser) => (await browser.newContext()).newPage()

async function slot(from: string, to: string, capacity: number) {
  const { error } = await db.from('visit_slots').insert({ tenant_id: TENANT_A, starts_at: from, ends_at: to, capacity })
  expect(error).toBeNull()
}

/** Everything on the booking page except the last tap. */
async function fillBooking(page: Page, time: string, name: string, phone: string, plots = 'p-102', site: string = A) {
  await page.goto(`${site}/book?plots=${plots}`)
  // Tomorrow, so the time of day the tests run at does not matter.
  await page.locator('label:has(input[name=date])').nth(1).click()
  await page.getByText(time, { exact: true }).click()
  await page.getByLabel('Aapka naam').fill(name)
  await page.getByLabel('Mobile number').fill(phone)
  await page.getByRole('checkbox', { name: /Maine upar padh liya hai/ }).check()
  await page.waitForTimeout(2100) // faster than this is taken for a script
}
const confirm = (page: Page) => page.getByRole('button', { name: 'Visit pakki karein' }).click()

test('a visitor picks plots, books, and the owner sees it without touching the screen', async ({ browser }) => {
  test.setTimeout(75_000)
  await slot('06:00', '06:30', 9)
  const owner = await open(browser, 'ownerA')
  await owner.goto(`${A}/app`)
  const page = await visitor(browser)
  await page.goto(`${A}/dehradun`)
  for (const code of ['P-102', 'P-103', 'P-104']) await page.getByRole('button', { name: new RegExp(`Visit mein jodein.*${code}`) }).click()
  await expect(page.getByRole('button', { name: /3 properties ho gayi.*P-105/ })).toHaveAttribute('aria-disabled', 'true')
  await page.getByRole('link', { name: 'Visit book karein' }).click()
  await page.getByRole('button', { name: 'Hatayein: P-103' }).click()
  await expect(page).toHaveURL(/plots=p-102,p-104$/)
  await fillBooking(page, '6:00 am – 6:30 am', 'Web Buyer', '9820000001', 'p-102,p-104')
  await page.getByText('Nahi', { exact: true }).click()
  await confirm(page)
  await expect(page.getByRole('heading', { name: 'Visit confirm ho gayi' })).toBeVisible()
  await expect(page.locator('main')).toContainText('P-104')
  await expect(page.locator('main')).not.toContainText('9820000001')

  // The owner's screen brings it in by itself.
  await expect(owner.getByText('Website se nayi visit: Web Buyer. Agent chunein.')).toBeVisible({ timeout: 25_000 })
  await owner.getByRole('link', { name: 'Website se nayi visit: Web Buyer. Agent chunein.' }).click()
  await expect(owner.getByText('Nahi, khareed ke niyam dekhein')).toBeVisible()
  await expect(owner.getByText('Kisi ko nahi diya').first()).toBeVisible()

  // The buyer finds the visit again, moves it, then cancels it.
  await page.goto(`${A}/`)
  await expect(page.getByRole('region', { name: 'Aapki visit' })).toHaveCount(0)
  await page.getByRole('link', { name: 'Meri visit' }).click()
  await page.getByRole('button', { name: 'Din ya time badlein' }).click()
  await page.locator('label:has(input[name=date])').nth(3).click()
  await page.getByText('6:00 am – 6:30 am', { exact: true }).last().click()
  await page.getByRole('button', { name: 'Naya time rakhein' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await owner.goto(`${A}/app`)
  await expect(owner.getByText('Web Buyer ne visit ka time badla')).toBeVisible()
  page.on('dialog', (d) => void d.accept())
  await page.getByRole('button', { name: 'Visit cancel karein' }).click()
  await expect(page.getByRole('heading', { name: 'Visit cancel ho gayi' })).toBeVisible()
  await owner.reload()
  await expect(owner.getByText('Web Buyer ne visit cancel ki')).toBeVisible()
})

test('a buyer an agent registered stays with that agent, and the owner is told why', async ({ browser }) => {
  await slot('06:30', '07:00', 9)
  const agent = await open(browser, 'agentA')
  await addLead(agent, '9820000002', 'Registered Buyer')
  await agent.getByRole('button', { name: 'Lead save karein' }).click()
  await agent.waitForURL(/leads\/[0-9a-f-]{36}/)
  const page = await visitor(browser)
  await fillBooking(page, '6:30 am – 7:00 am', 'Same Person', '+91 98200 00002')
  await confirm(page)
  await expect(page.getByText('Sample Agent aapko properties dikhayenge.')).toBeVisible()
  await agent.goto(`${A}/app/visits`)
  await expect(agent.getByText('Registered Buyer')).toBeVisible()
  await expect(agent.locator('main')).not.toContainText('Same Person')
  const owner = await open(browser, 'managerA')
  await owner.goto(`${A}/app`)
  await expect(owner.getByText('Registered Buyer ne website se visit book ki. Yeh lead Sample Agent ki hai, isliye unhe mili.')).toBeVisible()
})

test('two buyers cannot both take the last seat', async ({ browser }) => {
  await slot('07:00', '07:30', 1)
  const pages = await Promise.all([visitor(browser), visitor(browser)])
  await Promise.all(pages.map((page, i) => fillBooking(page, '7:00 am – 7:30 am', `Racer ${i}`, `982000001${i}`)))
  await Promise.all(pages.map(confirm))
  const won = (page: Page) => page.getByRole('heading', { name: 'Visit confirm ho gayi' })
  const full = (page: Page) => page.getByText('Yeh samay bhar gaya', { exact: false })
  await Promise.all(pages.map((page) => expect(won(page).or(full(page))).toBeVisible()))
  expect((await Promise.all(pages.map((page) => won(page).count()))).sort()).toEqual([0, 1])
  const { data } = await db.from('visits').select('id, visit_slots!inner(starts_at)').eq('tenant_id', TENANT_A).eq('visit_slots.starts_at', '07:00')
  expect(data).toHaveLength(1)
  // The next visitor sees it is full, and is not told how many seats there were.
  const late = await visitor(browser)
  await late.goto(`${A}/book?plots=p-102`)
  await late.locator('label:has(input[name=date])').nth(1).click()
  await expect(late.locator('label', { hasText: /^7:00 am/ }).getByRole('radio')).toBeDisabled()
})

test('changed terms and scripts are turned away', async ({ browser }) => {
  await slot('07:30', '08:00', 9)
  const page = await visitor(browser)
  await fillBooking(page, '7:30 am – 8:00 am', 'Tamper', '9820000020')
  await page.locator('input[name=seal]').evaluate((e: HTMLInputElement) => { e.value = 'x' })
  await confirm(page)
  await expect(page.getByText('Daam ya dealer fee abhi badli hai.', { exact: false })).toBeVisible()
  await fillBooking(page, '7:30 am – 8:00 am', 'Robot', '9820000020')
  await page.locator('input[name=website]').evaluate((e: HTMLInputElement) => { e.value = 'http://spam.example' })
  await confirm(page)
  await expect(page.getByText('Kuch theek nahi hua.', { exact: false })).toBeVisible()
  expect((await db.from('lead_contacts').select('lead_id').eq('phone', '+919820000020')).data).toEqual([])
})

test('a visit can be booked on the free address too', async ({ browser }) => {
  await slot('08:00', '08:30', 1)
  const page = await visitor(browser)
  const free = 'http://namuna.preview.localhost:3100'
  await fillBooking(page, '8:00 am – 8:30 am', 'Free Address Buyer', '9820000030', 'p-102', free)
  await confirm(page)
  await expect(page.getByRole('heading', { name: 'Visit confirm ho gayi' })).toBeVisible()
  await expect(page).toHaveURL(new RegExp(`^${free}`))
})

test('two dealers never mix, even when both pages come from the cache', async ({ request }) => {
  const [mineA, mineB] = [/Bhauwala|Uttarakhand|Namuna|namuna\./, /Udaharan|udaharan\.|Indore/]
  for (let round = 0; round < 3; round++) {
    for (const path of ['/', '/plots', '/sitemap.xml', '/robots.txt', '/contact']) {
      const [a, b] = await Promise.all([get(request, A + path), get(request, B + path)])
      const [ta, tb] = [await a.text(), await b.text()]
      expect(a.status()).toBe(200)
      expect(ta, `A ${path}`).not.toMatch(mineB)
      expect(tb, `B ${path}`).not.toMatch(mineA)
    }
  }
  expect(await (await get(request, `${A}/sitemap.xml`)).text()).toContain('<loc>https://namuna.localhost/dehradun/bhauwala/100-gaj-p-102</loc>')
  expect(await (await get(request, `${B}/sitemap.xml`)).text()).toContain('<loc>https://udaharan.localhost/')
  // Plot numbers repeat between dealers; the hostname decides which one it is.
  const [pa, pb] = await Promise.all([get(request, `${A}/og/p-102`), get(request, `${B}/og/p-102`)])
  expect(pa.headers()['content-type']).toBe('image/png')
  expect((await pa.body()).equals(await pb.body())).toBe(false)
  // Visitors get an app that opens the website, never the team's.
  const home = await (await get(request, `${A}/`)).text()
  expect(home).toContain('/site.webmanifest')
  expect(home).not.toContain('manifest.webmanifest')
})

test('one address for each plot, and nothing private in it', async ({ request }) => {
  const right = '/dehradun/bhauwala/100-gaj-p-102'
  const old = await get(request, `${A}/dehradun/kalyanpur/90-gaj-p-102`)
  expect([old.status(), old.headers().location]).toEqual([308, right])
  for (const path of ['/dehradun/bhauwala/100-gaj-p-9999', '/dehradun/bhauwala/100-gaj-p-101', '/indore', '/dehradun/nowhere', '/dehradun/bhauwala/x']) expect((await get(request, A + path)).status(), path).toBe(404)
  const html = await (await get(request, A + right)).text()
  expect(html).toContain('<link rel="canonical" href="https://namuna.localhost/dehradun/bhauwala/100-gaj-p-102"/>')
  expect(html).toContain('"price":"1850000"')
  expect(html).not.toMatch(/seller_|sellerPhone|document_path|plot_private|"lat"/)
})

test('a published plot is on the website at once, and gone once taken down', async ({ browser, request }) => {
  const owner = await open(browser, 'ownerA')
  const code = await publishPlot(owner, '175', '14000', '12.345678, 77.654321')
  const plot = owner.url()
  const page = await visitor(browser)
  await page.goto(`${A}/dehradun/kalyanpur`)
  await page.getByRole('link', { name: new RegExp(`₹24.5 lakh.*${code}`) }).click()
  await expect(page.getByText('175 gaj', { exact: false }).first()).toBeVisible()
  await expect(page.getByText(/Papers checked by Namuna Plots/)).toBeVisible()
  const address = page.url()
  for (const path of [new URL(address).pathname, '/plots?view=map']) expect(await (await get(request, A + path)).text(), path).not.toMatch(/12\.345|77\.654/)
  owner.on('dialog', (d) => void d.accept())
  await owner.goto(plot)
  await owner.getByRole('button', { name: 'Website se rokein' }).click()
  await expect(owner.getByText('Ruka hua', { exact: true })).toBeVisible()
  expect((await get(request, address)).status()).toBe(404)
})

test('filters and the map follow the address', async ({ page }) => {
  await page.goto(`${A}/dehradun`)
  await page.getByRole('button', { name: /^Filter/ }).click()
  await page.getByRole('dialog').getByLabel('Bhauwala').check()
  await page.getByRole('dialog').getByLabel('Daam, zyada se zyada').selectOption('20')
  await page.getByRole('dialog').getByRole('button', { name: 'Properties dikhayein' }).click()
  await expect(page).toHaveURL(/area=bhauwala.*max=20/)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 3 })).toHaveText([/₹18.5 lakh/])
  await page.getByRole('link', { name: 'Naksha' }).click()
  await expect(page.getByRole('button', { name: '₹18.5 lakh' })).toBeVisible()
  await expect(page.getByText('Jagah andaaze se dikhayi gayi hai', { exact: false })).toBeVisible()
  await page.goto(`${A}/dehradun?max=5`)
  await expect(page.getByText('Aisi koi property abhi nahi hai')).toBeVisible()
})

test('a second city brings the city picker, and a rule never leaves its own state', async ({ browser, request }) => {
  const page = await visitor(browser)
  const picker = page.getByRole('button', { name: /^Sheher: / })
  await page.goto(`${B}/`)
  await expect(page).toHaveTitle('Property in Indore | Udaharan Bhoomi')
  await expect(picker).toHaveCount(0)

  const owner = await open(browser, 'partner')
  await owner.goto(`${B}/app/settings/locations`)
  await addCity(owner, 'Uttarakhand', 'Dehradun', 'Dehradun')
  await expect(owner.getByRole('heading', { name: 'Dehradun', includeHidden: true })).toBeAttached()

  await page.reload()
  await picker.click()
  await page.getByRole('link', { name: 'Dehradun' }).click()
  await expect(page).toHaveURL(`${B}/dehradun`)
  await expect(page).toHaveTitle('Property in Dehradun | Udaharan Bhoomi')
  await expect(page.getByRole('heading', { name: 'Dehradun mein properties' })).toBeVisible()
  await expect(picker).toHaveText(/Dehradun/)
  expect(await (await get(request, `${B}/sitemap.xml`)).text()).toContain('https://udaharan.localhost/dehradun<')

  // An unchecked rule is hidden everywhere. Once checked, it shows on plots of its own state and no other.
  const here = `${A}/dehradun/bhauwala/100-gaj-p-102`
  const rule = 'nagar seema ke bahar rihaishi zameen ki seema 250 sq m'
  await page.goto(here)
  await expect(page.getByText('Ask us about local purchase rules')).toBeVisible()
  const admin = await open(browser, 'admin')
  await admin.goto(`${PLATFORM}/admin/state-rules`)
  await admin.getByRole('listitem').filter({ hasText: rule }).getByRole('button', { name: 'Badlein' }).click()
  await admin.getByLabel('Last checked').fill('2026-12-01')
  await admin.getByRole('button', { name: 'Save karein' }).click()
  await expect(admin.getByText('Save ho gaya')).toBeVisible()
  await page.goto(here)
  await expect(page.getByText(rule, { exact: false })).toBeVisible()
  await page.goto(`${A}/book?plots=p-102`)
  await expect(page.getByText(rule, { exact: false })).toBeVisible()
  await page.getByText('Haan', { exact: true }).click()
  await expect(page.getByText(rule, { exact: false })).toHaveCount(0)
  await page.goto(`${B}/indore`)
  await page.getByRole('heading', { level: 3 }).getByRole('link').first().click()
  await expect(page.getByText('Ask us about local purchase rules')).toBeVisible()
  await expect(page.locator('main')).not.toContainText(rule)
  await expect(page.locator('main')).not.toContainText('Uttarakhand')
})

test('an owner publishes without papers, and buyers are told they were not checked', async ({ browser, page }) => {
  const owner = await open(browser, 'ownerA')
  owner.on('dialog', (d) => void d.accept())
  await owner.goto(`${A}/app/plots/new`)
  await owner.getByLabel('Area').selectOption({ label: 'Kalyanpur' })
  await owner.getByLabel('Size').fill('333')
  await owner.getByLabel('Rate per gaj').fill('10000')
  await owner.getByRole('button', { name: 'Draft save karein' }).click()
  await owner.waitForURL(/\/app\/plots\/[0-9a-f-]{36}$/)
  await fillPapers(owner, [])
  for (const paper of ['Layout approval', 'Title papers']) {
    await owner.getByRole('button', { name: `Zaroorat nahi: ${paper}` }).click()
    await expect(owner.getByRole('button', { name: `Zaroorat nahi: ${paper}` })).toHaveCount(0)
  }
  await owner.getByRole('button', { name: 'Publish karein' }).click()
  await expect(owner.getByText('Live', { exact: true })).toBeVisible()
  await page.goto(`${A}/plots`)
  await page.locator('a[href*="/333-gaj"]').first().click()
  await expect(page.getByText('Namuna Plots ne yeh check nahi kiye: Layout approval, Title papers.', { exact: false })).toBeVisible()
  await expect(page.getByText(/Papers checked by/)).toHaveCount(0)
})

test('the map shows street map pictures behind the prices, also on a phone', async ({ page }) => {
  // The real pictures are not fetched in tests.
  const asked: string[] = []
  await page.route('https://tile.openstreetmap.org/**', (route) => { asked.push(route.request().url()); return route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#9c9"/></svg>' }) })
  await page.goto(`${A}/plots?view=map`)
  const pictures = page.locator('.map-pictures img')
  await expect(pictures.first()).toBeVisible()
  expect(await pictures.count()).toBeGreaterThan(3)
  for (const url of asked) expect(url).toMatch(/\/\d+\/\d+\/\d+\.png$/)
  expect(await page.locator('.map-pictures').evaluate((box) => box.getBoundingClientRect().height)).toBeGreaterThan(300)
  await expect(page.getByRole('link', { name: /OpenStreetMap/ })).toBeVisible()
})

test('the owner links social media pages, and they stand at the foot of the website', async ({ browser, page }) => {
  const owner = await open(browser, 'ownerA')
  await owner.goto(`${A}/app/settings/public-page`)
  await owner.getByLabel('Instagram').fill('https://evil.example/instagram')
  await owner.getByRole('button', { name: 'Save karein' }).click()
  await expect(owner.getByText('Social media ka ek link sahi nahi hai', { exact: false })).toBeVisible()
  await owner.getByLabel('Instagram').fill('@sample.plots')
  await owner.getByRole('button', { name: 'Save karein' }).click()
  await expect(owner.getByText('Save ho gaya')).toBeVisible()
  await page.goto(`${A}/`)
  const link = page.getByRole('contentinfo').getByRole('link', { name: 'Instagram' })
  await expect(link).toHaveAttribute('href', 'https://www.instagram.com/sample.plots')
  await expect(page.getByRole('contentinfo').getByRole('link', { name: 'Facebook' })).toHaveCount(0)
})

test('on a phone the whole name is readable and the menu is at the bottom', async ({ browser }) => {
  const page = await visitor(browser)
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto(`${B}/`)
  const name = page.getByRole('banner').getByText('Udaharan Bhoomi')
  expect(await name.evaluate((e) => e.scrollWidth <= e.clientWidth && e.getBoundingClientRect().width > 60)).toBe(true)
  const bar = page.getByRole('navigation', { name: 'Menu' })
  await expect(bar.getByRole('link', { name: 'Login' })).toBeVisible()
  // Without a graphics card the 3D town takes the test browser's time, so the pages get longer to change.
  await bar.getByRole('link', { name: 'Khojein' }).click()
  await expect(page).toHaveURL(`${B}/plots`, { timeout: 15_000 })
  // The filters float over the list, clear of the bar, wherever the visitor has scrolled to.
  const filters = page.getByRole('button', { name: 'Filter', exact: false }).first()
  await page.mouse.wheel(0, 500)
  await expect(filters).toBeInViewport()
  const [f, b] = [await filters.boundingBox(), await bar.boundingBox()]
  expect(f!.y + f!.height).toBeLessThan(b!.y)
  await bar.getByRole('button', { name: 'Menu' }).click()
  await page.getByRole('dialog').getByRole('link', { name: 'Sampark karein' }).click()
  await expect(page).toHaveURL(`${B}/contact`, { timeout: 15_000 })
  await expect(page.getByRole('banner').getByRole('button', { name: 'Menu' })).toHaveCount(0)
})
