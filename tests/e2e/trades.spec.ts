import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'
import sharp from 'sharp'
import { addArea, addCity, get, login, open, PLATFORM } from './helpers'

process.loadEnvFile('.env.local')
const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } })
const photo = async (color: string) => ({ name: 'a.jpg', mimeType: 'image/jpeg', buffer: await sharp({ create: { width: 1200, height: 900, channels: 3, background: color } }).jpeg().toBuffer() })
const fine = async (page: Page) => {
  await expect(page).toHaveTitle(/./) // after a redirect the title may arrive a moment later
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual([])
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth - screen.width)).toBeLessThanOrEqual(0)
}
/** A new website speaks English until somebody chooses. These tests read Hinglish. */
const hinglish = async (page: Page, site: string) => { await page.context().addCookies([{ name: 'lang', value: 'hi-Latn', url: site }]); return page }
const signUp = async (page: Page, kind: RegExp, name: string, trades: string[] = []) => {
  await page.goto(`${PLATFORM}/onboarding`)
  await page.getByRole('radio', { name: kind }).check()
  for (const trade of trades) await page.getByRole('checkbox', { name: trade }).check()
  await page.getByLabel('Business ka naam').fill(name)
  await page.getByLabel('Aapka naam').fill('Sample Owner')
  await page.getByText('Mujhe niyam manzoor hain.', { exact: false }).click()
  await page.getByRole('button', { name: 'Business kholein' }).click()
  await expect(page.getByRole('heading', { name: 'Aapki jagah taiyar hai' })).toBeVisible()
  // phase5.spec.ts changes for a while where new businesses get their address. These two always stay on localhost.
  const { data } = await db.from('tenants').select('id, slug').eq('name', name).single()
  await db.from('tenant_domains').upsert({ tenant_id: data!.id, hostname: `${data!.slug}.localhost`, kind: 'preview', status: 'live' }, { onConflict: 'hostname', ignoreDuplicates: true }).throwOnError()
}

test('an interior designer opens a website, shows prices and work, is found by area and gets an enquiry', async ({ browser, request }) => {
  test.setTimeout(180_000)
  const SITE = 'http://sample-interiors.localhost:3100'
  const owner = await hinglish(await (await browser.newContext()).newPage(), SITE)
  owner.on('dialog', (d) => void d.accept())
  // The link on the front page remembers what it was for.
  await owner.goto(PLATFORM)
  await owner.getByRole('link', { name: 'Interior designer' }).click()
  await expect(owner.getByText('Yahan abhi koi nahi')).toBeVisible()
  await owner.locator('p', { hasText: 'Kya aap ye kaam karte hain?' }).getByRole('link').click()
  await owner.waitForURL(`${PLATFORM}/signup`)
  await owner.getByLabel('Mobile number').fill('9000000081')
  await owner.waitForTimeout(2_100) // faster than this is not a person
  await owner.getByRole('button', { name: 'Code bhejein' }).click()
  await owner.getByLabel('6 ank ka code').fill('123456')
  await owner.getByRole('button', { name: 'Login karein' }).click()
  await owner.waitForURL(`${PLATFORM}/onboarding`)
  await expect(owner.getByRole('radio', { name: /^Contractor, designer/ })).toBeChecked()
  await signUp(owner, /^Contractor, designer/, 'Sample Interiors', ['Interior designer'])

  // The team's app has no screens about property.
  await owner.waitForTimeout(5_500) // one code per number every 5 seconds
  await login(owner, SITE, '9000000081')
  await expect(owner.getByRole('link', { name: 'Properties' })).toHaveCount(0)
  await owner.goto(`${SITE}/app/settings/locations`)
  await addCity(owner, 'Uttarakhand', 'Dehradun', 'Dehradun')
  await addArea(owner, 'Dehradun', 'Kalyanpur')
  await owner.goto(`${SITE}/app/services`)
  await expect(owner.getByText('Website par nahi')).toBeVisible()
  await owner.getByRole('button', { name: /^Service jodein/ }).click()
  await owner.getByRole('dialog').getByLabel('Service ka naam').fill('Sample kitchen')
  await owner.getByRole('dialog').getByLabel('Rate (rupaye)').fill('1450')
  await owner.getByRole('dialog').getByLabel('Rate kiska').selectOption('sqft')
  await owner.getByRole('dialog').getByRole('button', { name: 'Save karein' }).click()
  await expect(owner.getByText('₹1,450 per sq ft')).toBeVisible()
  await owner.getByRole('button', { name: /^Kiya hua kaam jodein/ }).click()
  await owner.getByRole('dialog').getByLabel('Kya kaam tha?').fill('Sample 2 BHK')
  await owner.getByRole('dialog').getByLabel('Kaam ki photo').setInputFiles([await photo('#b98a5a'), await photo('#6f8f7a')])
  await owner.getByRole('dialog').getByLabel('Ye hamara apna kaam hai').check()
  await owner.getByRole('dialog').getByRole('button', { name: 'Save karein' }).click()
  await expect(owner.getByText('Sample 2 BHK')).toBeVisible()
  expect((await get(request, `${SITE}/services`)).status()).toBe(404)
  await owner.getByRole('button', { name: 'Website par laayein' }).click()
  await expect(owner.getByText('Website par hai')).toBeVisible()
  await expect(owner.getByText(/tak paid$/)).toBeVisible()
  await fine(owner)

  // A visitor finds them by area, on the platform's website.
  const visitor = await hinglish(await (await browser.newContext()).newPage(), SITE)
  await visitor.goto(`${PLATFORM}/professionals/interior-designer/uttarakhand/dehradun/dehradun/kalyanpur`)
  await expect(visitor.getByRole('heading', { name: 'Sample Interiors' })).toBeVisible()
  await fine(visitor)
  await visitor.goto(`${PLATFORM}/dealers`)
  await expect(visitor.getByRole('link', { name: 'Sample Interiors' })).toHaveCount(0)
  await visitor.goto(SITE)
  await expect(visitor.getByRole('heading', { level: 1 })).toHaveText('Dehradun mein Interior designer')
  await expect(visitor.getByText('Pasand ki property nahi mili?')).toHaveCount(0)
  await fine(visitor)
  await visitor.goto(`${SITE}/plots`)
  await expect(visitor).toHaveURL(`${SITE}/`)
  await visitor.goto(`${SITE}/works`)
  const picture = visitor.getByRole('img', { name: 'Sample 2 BHK, 1/2' })
  await expect.poll(() => picture.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0)
  await fine(visitor)
  await visitor.goto(`${SITE}/services`)
  await fine(visitor)
  await visitor.getByLabel('Aapko kya chahiye?').selectOption({ label: 'Sample kitchen · ₹1,450 per sq ft' })
  await visitor.getByLabel('Aapka naam').fill('Dev Sample')
  await visitor.getByLabel('Mobile number').fill('9811100081')
  await visitor.getByRole('main').getByRole('checkbox').check()
  await visitor.waitForTimeout(2500)
  await visitor.getByRole('button', { name: 'Bhejein', exact: true }).click()
  await expect(visitor.getByText('Mil gaya')).toBeVisible()
  await owner.goto(`${SITE}/app/enquiries`)
  await expect(owner.getByText('Dev Sample')).toBeVisible()
  await expect(owner.getByText('Sample kitchen')).toBeVisible()

  await owner.goto(`${SITE}/app/services`)
  await owner.getByRole('button', { name: 'Website se hataayein' }).click()
  await expect(owner.getByText('Website par nahi')).toBeVisible()
  await visitor.goto(`${PLATFORM}/professionals/interior-designer`)
  await expect(visitor.getByRole('link', { name: 'Sample Interiors' })).toHaveCount(0)
})

test('a small developer signs up and later also offers building work', async ({ browser }) => {
  test.setTimeout(75_000) // two logins with their waits, and a long walk
  const SITE = 'http://sample-builders.localhost:3100'
  const owner = await hinglish(await (await browser.newContext()).newPage(), SITE)
  await owner.goto(`${PLATFORM}/signup`)
  await owner.getByLabel('Mobile number').fill('9000000082')
  await owner.waitForTimeout(2_100)
  await owner.getByRole('button', { name: 'Code bhejein' }).click()
  await owner.getByLabel('6 ank ka code').fill('123456')
  await owner.getByRole('button', { name: 'Login karein' }).click()
  await owner.waitForURL(`${PLATFORM}/onboarding`)
  await signUp(owner, /^Builder ya developer/, 'Sample Builders')
  await owner.waitForTimeout(5_500) // one code per number every 5 seconds
  await login(owner, SITE, '9000000082')
  await expect(owner.getByRole('link', { name: 'Properties' }).first()).toBeVisible()
  await owner.goto(`${SITE}/app/settings/business`)
  await expect(owner.getByRole('radio', { name: /^Builder ya developer/ })).toBeChecked()
  await owner.getByRole('checkbox', { name: 'Building contractor' }).check()
  await owner.getByRole('main').getByRole('button', { name: 'Save karein' }).click()
  await expect(owner.getByRole('main').getByRole('status')).toHaveText('Save ho gaya')
  await owner.goto(`${SITE}/app/services`)
  await expect(owner.getByRole('heading', { name: 'Building contractor' })).toBeVisible()

  // A line under the name. The name steps aside only once a logo stands there. This website is this test's own, so nobody else is looking at it.
  const guest = await hinglish(await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage(), SITE)
  const head = guest.getByRole('banner')
  await owner.goto(`${SITE}/app/settings/brand`)
  await owner.getByLabel('Tagline').fill('Pahadon mein aapka ghar')
  await owner.getByLabel('Logo ke saath naam dikhayein').uncheck()
  await owner.getByRole('button', { name: 'Save karein', exact: true }).click()
  await expect(owner.getByText('Save ho gaya').first()).toBeVisible()
  await guest.goto(SITE)
  await expect(head.getByText('Sample Builders', { exact: true })).toBeVisible()
  await expect(head.getByText('Pahadon mein aapka ghar')).toBeVisible()
  await fine(guest)
  await owner.getByLabel('Logo', { exact: true }).setInputFiles(await photo('#225588'))
  await expect(owner.getByText('1 file taiyaar')).toBeVisible()
  await owner.getByRole('button', { name: 'Save karein', exact: true }).click()
  await expect(owner.getByLabel('Logo hatayein')).toBeVisible()
  await guest.reload()
  await expect(head.getByRole('img', { name: 'Sample Builders' })).toBeVisible()
  await expect(head.getByText('Sample Builders', { exact: true })).toHaveCount(0)
  await expect(head.getByText('Pahadon mein aapka ghar')).toBeVisible()
  await fine(guest)
})

test('the admin keeps the list of trades and their price', async ({ browser }) => {
  const admin = await open(browser, 'admin')
  await admin.goto(`${PLATFORM}/admin/trades`)
  await admin.getByRole('button', { name: 'Kaam jodein' }).click()
  await admin.getByRole('dialog').locator('[name=name_en]').fill('Pest control')
  await admin.getByRole('dialog').getByRole('button', { name: 'Save karein' }).click()
  await expect(admin.getByText('/professionals/pest-control')).toBeVisible()
  await admin.goto(`${PLATFORM}/admin/credits`)
  await admin.getByLabel('Ek kaam ke credit').fill('2')
  await admin.getByRole('button', { name: 'Kaam ke credit save karein' }).click()
  await expect(admin.locator('form', { has: admin.getByLabel('Ek kaam ke credit') }).getByRole('status')).toHaveText('Save ho gaya')
  await admin.goto(`${PLATFORM}/pricing`)
  await expect(admin.getByText('2 credit mein ek kaam', { exact: false })).toBeVisible()
  await admin.goto(`${PLATFORM}/admin/credits`)
  await admin.getByLabel('Ek kaam ke credit').fill('1')
  await admin.getByRole('button', { name: 'Kaam ke credit save karein' }).click()
  await expect(admin.locator('form', { has: admin.getByLabel('Ek kaam ke credit') }).getByRole('status')).toHaveText('Save ho gaya')
})
