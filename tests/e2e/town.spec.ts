import { expect, test, type Page } from '@playwright/test'
import { hinglish } from '../../playwright.config'
import { A, B, fastPhone, get, open, PLATFORM } from './helpers'

const NAME = 'Properties ka 3D sheher'
const ready = (page: Page) => expect(page.locator('.town[data-ready=true] canvas')).toHaveCount(1, { timeout: 20_000 })

test('the town turns under the finger, and a tap opens the property', async ({ browser }) => {
  // A test computer has no graphics card and draws slowly.
  test.setTimeout(60_000)
  const page = await (await browser.newContext({ storageState: hinglish, viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' })).newPage()
  await fastPhone(page)
  await page.goto(`${A}/`)
  await ready(page)
  const town = page.getByRole('group', { name: NAME })
  const name = town.getByRole('link').first()
  await expect(name).toBeVisible()
  const place = () => page.locator('.town-tag').first().evaluate((e) => e.style.transform)
  const box = (await town.boundingBox())!
  const [before, y] = [await place(), box.y + 130]
  await page.mouse.move(box.x + 700, y)
  await page.mouse.down()
  await page.mouse.move(box.x + 780, y, { steps: 5 })
  await page.mouse.up()
  await expect.poll(place).not.toBe(before)
  await expect(page).toHaveURL(`${A}/`)
  await page.reload()
  await town.getByRole('link').first().click()
  await expect(page).toHaveURL(/-p-\d+$/, { timeout: 15_000 })
})

test('the search is on the first screen, says how many it will find, and is right', async ({ page }) => {
  await page.goto(`${A}/`)
  const go = page.getByRole('button', { name: /^Properties dekhein/ })
  const [box, bar] = [(await go.boundingBox())!, page.viewportSize()!.height]
  // The sample strip, which real dealers do not have, takes up to 64 pixels.
  expect(box.y + box.height).toBeLessThan(bar + 64)
  await page.getByLabel('Budget').selectOption('20')
  const n = Number(/\d+/.exec((await go.textContent())!)![0])
  expect(n).toBeGreaterThan(0)
  await go.click()
  await expect(page).toHaveURL(/max=20/, { timeout: 15_000 })
  await expect(page.getByText(`Properties: ${n}`, { exact: true }).first()).toBeVisible()
})

test('a phone that saves data gets the light drawing, never the 3D library', async ({ browser }) => {
  const page = await (await browser.newContext({ storageState: hinglish })).newPage()
  await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true } }))
  await page.goto(`${A}/`)
  await expect(page.locator('.city')).toHaveCount(1)
  await expect(page.locator('canvas')).toHaveCount(0)
  await expect(page.getByRole('group', { name: NAME }).getByRole('link').first()).toBeVisible()
})

test('movement can be stopped, and the platform starts with a search for property', async ({ browser }) => {
  const page = await (await browser.newContext({ storageState: hinglish, reducedMotion: 'no-preference' })).newPage()
  await fastPhone(page)
  await page.goto(PLATFORM)
  await ready(page)
  await page.getByRole('button', { name: 'Hilna rokein' }).click()
  await expect(page.getByRole('button', { name: 'Phir chalayein' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Apne ilaake mein property dhoondhein')
  await page.getByRole('searchbox').fill('Dehradun')
  await page.getByRole('button', { name: 'Dhoondhein' }).click()
  await expect(page).toHaveURL(/\/dealers\?q=Dehradun/)
})

test('somebody sees their own website before signing up, a dealer as well as a contractor', async ({ page }) => {
  await page.goto(PLATFORM)
  await expect(page.locator('.try')).toContainText('Leads')
  await page.getByLabel('Business ka naam').fill('Pahadi Homes')
  await page.getByLabel('Aapka shehar').fill('Mussoorie')
  await expect(page.locator('.try')).toContainText('Pahadi Homes')
  await expect(page.locator('.try')).toContainText('Mussoorie')
  await expect(page.getByText('pahadi-homes', { exact: false })).toBeVisible()
  const tint = () => page.locator('.try').evaluate((e) => getComputedStyle(e).getPropertyValue('--accent'))
  const before = await tint()
  await page.locator('input[name=try-colour]').nth(1).check({ force: true })
  expect(await tint()).not.toBe(before)
  await page.getByRole('radio', { name: 'Contractor, designer, vastu ya doosra kaam' }).check()
  await expect(page.locator('.try')).toContainText('Quotation')
  await expect(page.locator('.try')).not.toContainText('Leads')
  await page.getByRole('link', { name: 'Isi naam se shuru karein' }).click()
  await page.waitForURL(`${PLATFORM}/signup`)
  expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem('try-site')!).kind)).toBe('service')
})

test('a dealer chooses the land and the weather, one for the home page and one for the other pages', async ({ browser, page, request }) => {
  await fastPhone(page)
  const owner = await open(browser, 'partner')
  await owner.goto(`${B}/app/settings/brand`)
  const card = owner.locator('form').filter({ hasText: 'Nazara aur mausam' })
  await card.locator('label').filter({ has: owner.locator('input[name=home-land][value=peaks]') }).click()
  await card.locator('label').filter({ has: owner.locator('input[name=home-weather][value=mist]') }).click()
  await card.getByLabel('Property list aur baaki pages par alag picture dikhayein').check()
  await card.locator('label').filter({ has: owner.locator('input[name=head-land][value=desert]') }).click()
  await card.locator('label').filter({ has: owner.locator('input[name=head-weather][value=hot]') }).click()
  await card.getByRole('button', { name: 'Nazara save karein' }).click()
  await expect(card.getByText('Save ho gaya')).toBeVisible()
  await page.goto(B)
  await expect(page.locator('main section[data-land]').first()).toHaveAttribute('data-land', 'peaks')
  await expect(page.locator('main section[data-weather]').first()).toHaveAttribute('data-weather', 'mist')
  await page.goto(`${B}/plots`)
  const head = page.locator('section[data-land]').filter({ has: page.getByRole('heading', { level: 1 }) })
  await expect(head).toHaveAttribute('data-land', 'desert')
  await expect(head.locator('.town[data-ready=true] canvas')).toHaveCount(1, { timeout: 45_000 })
  // Another dealer's website keeps its own.
  expect(await (await get(request, `${A}/plots`)).text()).not.toContain('data-land="desert"')
})

test('the filters beside the list have no scroll bar of their own', async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 700 } })).newPage()
  await page.goto(`${A}/plots`)
  const filters = page.locator('main aside')
  await expect(filters).toBeVisible()
  expect(await filters.evaluate((el) => [getComputedStyle(el).overflowY, el.scrollHeight - el.clientHeight])).toEqual(['visible', 0])
})

test('a slow answer, few processors or lost graphics do not cost the visitor the town', async ({ browser }) => {
  test.setTimeout(90_000)
  const page = await (await browser.newContext({ reducedMotion: 'reduce' })).newPage()
  // What an iPhone says about itself, on a network the browser takes for 3G.
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'hardwareConcurrency', { get: () => 4 })
    Object.defineProperty(Navigator.prototype, 'deviceMemory', { get: () => undefined })
    Object.defineProperty(Navigator.prototype, 'connection', { get: () => ({ effectiveType: '3g', saveData: false }) })
  })
  await page.goto(PLATFORM)
  await ready(page)
  await page.locator('.town-canvas').evaluate((c) => (c as HTMLCanvasElement).getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext())
  await expect(page.locator('.town[data-ready=false]')).toHaveCount(1)
  // The drawing stands there meanwhile.
  await expect(page.locator('.town-wait').first()).toHaveCSS('opacity', '1')
  await ready(page)
})
