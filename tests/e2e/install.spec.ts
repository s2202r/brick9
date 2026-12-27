import { expect, test } from '@playwright/test'
import { hinglish } from '../../playwright.config'
import { A, get, PLATFORM, state } from './helpers'

const fresh = { storageState: { ...hinglish, origins: [] } }
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
const COMPUTER = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36'

for (const [where, name] of [[A, 'dealer'], [PLATFORM, 'platform']] as const) {
  test(`a visitor on a phone is offered the app of the ${name}, once`, async ({ browser }) => {
    const page = await (await browser.newContext(fresh)).newPage()
    await page.goto(where)
    const card = page.getByRole('complementary', { name: 'App phone par lagayein' })
    await expect(card).toBeVisible()
    expect(await card.locator('img').evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0)
    await card.getByRole('button', { name: 'Baad mein' }).click()
    await expect(card).toHaveCount(0)
    await page.reload()
    await page.waitForTimeout(3200)
    await expect(card).toHaveCount(0)
  })
}

test('one tap installs where the phone allows it, and an iPhone is shown how', async ({ browser }) => {
  const page = await (await browser.newContext(fresh)).newPage()
  await page.goto(A)
  await page.evaluate(() => { const e = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt: () => { document.title = 'asked'; return Promise.resolve() } }); window.dispatchEvent(e) })
  await page.getByRole('complementary', { name: 'App phone par lagayein' }).getByRole('button', { name: 'App lagayein' }).click()
  await expect(page).toHaveTitle('asked')

  const iphone = await (await browser.newContext({ ...fresh, userAgent: IPHONE })).newPage()
  await iphone.goto(`${A}/plots`)
  await iphone.getByRole('complementary', { name: 'App phone par lagayein' }).getByRole('button', { name: 'App lagayein' }).click()
  await expect(iphone.getByRole('dialog').getByRole('listitem')).toHaveCount(3)
})

test('it leaves computers, the booking and the team alone', async ({ browser }) => {
  const [computer, phone, owner] = [await browser.newContext({ ...fresh, userAgent: COMPUTER }), await browser.newContext(fresh), await browser.newContext({ storageState: state('ownerA') })]
  const pages = await Promise.all([[computer, '/'], [phone, '/book'], [owner, '/']].map(async ([c, path]) => { const p = await (c as typeof phone).newPage(); await p.addInitScript(() => localStorage.removeItem('install-later')); await p.goto(A + path); return p }))
  await pages[0]!.waitForTimeout(3200)
  for (const p of pages) await expect(p.getByRole('complementary', { name: 'App phone par lagayein' })).toHaveCount(0)
})

test('the visitors\' app opens the website and the team\'s app opens the team\'s side', async ({ request }) => {
  const read = async (url: string) => (await get(request, url)).json()
  const [site, team, platform] = [await read(`${A}/site.webmanifest`), await read(`${A}/manifest.webmanifest`), await read(`${PLATFORM}/site.webmanifest`)]
  expect([site.id, site.start_url, site.name]).toEqual(['/', '/', 'Namuna Plots'])
  expect([team.id, team.start_url]).toEqual(['/app', '/app'])
  expect(platform.start_url).toBe('/')
  const icon = await request.get(`${PLATFORM}${platform.icons[1].src}`)
  expect(icon.headers()['content-type']).toBe('image/png')
})
