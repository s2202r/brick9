import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import sharp from 'sharp'
import { A, B, fastPhone, get, open, PLATFORM } from './helpers'

// These tests dress the same websites, so they take turns.
test.describe.configure({ mode: 'default' })

const picture = async (background: string, width = 1600, height = 900) => ({ name: 'p.png', mimeType: 'image/png', buffer: await sharp({ create: { width, height, channels: 3, background } }).png().toBuffer() })
const middle = async (body: Buffer) => { const { data } = await sharp(body).resize(1, 1).removeAlpha().raw().toBuffer({ resolveWithObject: true }); return [...data] }
const near = (a: number[], b: number[]) => a.every((x, i) => Math.abs(x - b[i]!) < 30)

async function upload(page: Page) {
  await page.getByLabel('Photos jodein').setInputFiles([await picture('#cc0000'), await picture('#0000cc')])
  await expect(page.getByText('2 file taiyaar')).toBeVisible()
  await page.getByRole('button', { name: 'Photos upload karein' }).click()
  await expect(page.getByRole('img', { name: 'Photo 2' })).toBeVisible()
}

test('an owner sets the tab icon and a photo slider, and only their own site changes', async ({ browser, request }) => {
  const owner = await open(browser, 'partner')
  await owner.goto(`${B}/app/settings/brand`)
  await upload(owner)
  await owner.getByRole('button', { name: 'Sabse pehle dikhayein: 2' }).click()
  await expect.poll(async () => near(await middle(await (await get(request, `${B}/media/hero-1/480`)).body()), [0, 0, 204])).toBe(true)
  await owner.getByLabel('Tab icon (favicon)').setInputFiles(await picture('#00aa44', 300, 300))
  await expect(owner.getByText('1 file taiyaar')).toBeVisible()
  await owner.getByRole('button', { name: 'Save karein', exact: true }).click()
  await expect(owner.getByLabel('Tab icon hatayein')).toBeVisible()
  const icon = await get(request, `${B}/app-icon/512`)
  expect(icon.headers()['content-type']).toBe('image/png')
  expect(near(await middle(await icon.body()), [0, 170, 68])).toBe(true)

  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })).newPage()
  await page.goto(`${B}/`)
  const slider = page.getByRole('group', { name: 'Photos' })
  await expect(slider.getByText('1/2')).toBeVisible()
  // Less motion was asked for, so nothing moves by itself.
  await expect(slider.getByRole('button', { name: 'Photos chalayein' })).toBeVisible()
  await slider.getByRole('button', { name: 'Agli photo' }).click()
  await expect(slider.getByText('2/2')).toBeVisible()
  await slider.getByRole('button', { name: 'Agli photo' }).click()
  await expect(slider.getByText('1/2')).toBeVisible()
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
  expect(violations.map((v) => v.id)).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)

  const lively = await (await browser.newContext({ reducedMotion: 'no-preference' })).newPage()
  await lively.goto(`${B}/`)
  await expect(lively.getByText('2/2')).toBeVisible({ timeout: 9000 })
  await lively.getByRole('button', { name: 'Photos rokein' }).click()
  await expect(lively.getByRole('button', { name: 'Photos chalayein' })).toBeVisible()

  expect((await get(request, `${A}/media/hero-1/480`)).status()).toBe(404)
  expect((await get(request, `${B}/media/hero-9/480`)).status()).toBe(404)

  // Taking the last photo out brings the drawing back.
  owner.on('dialog', (d) => d.accept())
  for (const left of [1, 0]) {
    await owner.getByRole('button', { name: 'Hatayein: Photo 1' }).click()
    await expect(owner.getByRole('img', { name: /^Photo \d$/ })).toHaveCount(left)
  }
  await page.reload()
  await expect(slider).toHaveCount(0)
})

test('an owner chooses, changes and switches off the 3D view', async ({ browser }) => {
  const owner = await open(browser, 'partner')
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })).newPage()
  await fastPhone(page)
  const choose = async (name: RegExp, pick?: boolean) => {
    await owner.goto(`${B}/app/settings/brand`)
    await owner.getByRole('radio', { name }).check()
    if (pick) await owner.getByRole('checkbox', { name: /P-\d+/ }).last().check()
    await owner.getByRole('button', { name: '3D view lagayein' }).click()
    await expect(owner.getByText('Save ho gaya').first()).toBeVisible()
    await page.goto(`${B}/`)
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
    expect(violations.map((v) => v.id)).toEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollWidth - screen.width)).toBeLessThanOrEqual(0)
  }
  const city = page.getByRole('group', { name: 'Properties ka 3D sheher' })
  await choose(/^Ek property/, true)
  await expect(city).toHaveCount(0)
  await expect(page.locator('section').first().getByRole('link')).toHaveCount(1)
  await choose(/^3D band/)
  await expect(page.locator('section').first().locator('.town, .city, .sky > div > svg')).toHaveCount(0)
  await choose(/^Sirf 3D sheher/)
  await expect(page.locator('.town[data-ready=true]')).toHaveCount(1)
  await expect(page.locator('section').first().getByRole('link')).toHaveCount(0)
  await choose(/^3D sheher, meri/)
  await expect(city.getByRole('link').first()).toBeVisible()
})

test('the platform admin dresses the platform website, and a dealer\'s stays as it is', async ({ browser, request }) => {
  const admin = await open(browser, 'admin')
  await admin.goto(`${PLATFORM}/admin/look`)
  await admin.getByLabel('Logo', { exact: true }).setInputFiles(await picture('#123456', 300, 100))
  await admin.getByLabel('Tab icon (favicon)').setInputFiles(await picture('#00aa44', 200, 200))
  await expect(admin.getByText('1 file taiyaar')).toHaveCount(2)
  await admin.getByRole('button', { name: 'Save karein', exact: true }).click()
  await expect(admin.getByLabel('Logo hatayein')).toBeVisible()
  await upload(admin)
  expect((await get(request, `${PLATFORM}/mark`)).headers()['content-type']).toBe('image/png')
  expect((await get(request, `${PLATFORM}/media/logo/480`)).headers()['content-type']).toBe('image/webp')
  const page = await (await browser.newContext()).newPage()
  await page.goto(PLATFORM)
  await expect(page.getByRole('group', { name: 'Photos' })).toBeVisible()
  await expect(page.locator('header img')).toHaveCount(1)
  expect((await get(request, `${A}/media/logo/480`)).status()).toBe(404)

  admin.on('dialog', (d) => d.accept())
  for (const left of [1, 0]) {
    await admin.getByRole('button', { name: 'Hatayein: Photo 1' }).click()
    await expect(admin.getByRole('img', { name: /^Photo \d$/ })).toHaveCount(left)
  }
  await admin.getByLabel('Logo hatayein').check()
  await admin.getByLabel('Tab icon hatayein').check()
  await admin.getByRole('button', { name: 'Save karein', exact: true }).click()
  await expect(admin.getByLabel('Logo hatayein')).toHaveCount(0)
  expect((await get(request, `${PLATFORM}/mark`)).headers()['content-type']).toBe('image/svg+xml')
})

test('a dealer cannot open the platform look', async ({ browser }) => {
  const owner = await open(browser, 'ownerA')
  await owner.goto(`${PLATFORM}/admin/look`)
  await expect(owner.getByLabel('Logo', { exact: true })).toHaveCount(0)
})

test('the platform website carries its own tagline', async ({ browser }) => {
  const admin = await open(browser, 'admin')
  const visitor = await (await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })).newPage()
  const save = async (text: string) => {
    await admin.getByLabel('Tagline').fill(text)
    await admin.getByRole('button', { name: 'Save karein', exact: true }).click()
    await expect(admin.getByText('Save ho gaya').first()).toBeVisible()
  }
  await admin.goto(`${PLATFORM}/admin/look`)
  await save('Property aur ghar ka kaam')
  await visitor.goto(PLATFORM)
  await expect(visitor.getByRole('banner').getByText('Property aur ghar ka kaam')).toBeVisible()
  expect(await visitor.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await admin.reload()
  await save('')
  await visitor.reload()
  await expect(visitor.getByText('Property aur ghar ka kaam')).toHaveCount(0)
})
