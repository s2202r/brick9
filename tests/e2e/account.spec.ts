import { expect, test, type Page } from '@playwright/test'
import { A, get, login, open, PLATFORM } from './helpers'

const phone = { width: 390, height: 844 }
const wide = { width: 1280, height: 800 }
test.use({ viewport: wide })
const top = (page: Page) => page.getByRole('banner')
const cookies = async (page: Page) => (await page.context().cookies()).filter((c) => c.name.startsWith('sb-'))

test('a visitor is offered the login, on both kinds of website', async ({ page }) => {
  await page.goto(PLATFORM)
  await expect(top(page).getByRole('link', { name: 'Login' })).toHaveAttribute('href', '/signup')
  await expect(page.getByRole('button', { name: 'Logout' })).toHaveCount(0)
  await page.goto(A)
  await expect(top(page).getByRole('link', { name: 'Owner aur team login' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Logout' })).toHaveCount(0)
})

test('the admin sees the account and logs out on the platform website', async ({ page }) => {
  await login(page, PLATFORM, '9000000001', '/admin/login')
  await page.goto(`${PLATFORM}/pricing`)
  await expect(top(page).getByRole('link', { name: 'Login' })).toHaveCount(0)
  await top(page).getByRole('link', { name: 'Mera account' }).click()
  await expect(page).toHaveURL(/\/admin/)
  await page.goto(`${PLATFORM}/admin/login`)
  await expect(page).not.toHaveURL(/login/)
  await page.goto(PLATFORM)
  await page.setViewportSize(phone)
  await top(page).getByRole('button', { name: 'Menu' }).click()
  await expect(page.getByRole('dialog').getByRole('link', { name: 'Mera account' })).toBeVisible()
  await page.getByRole('dialog').getByRole('button', { name: 'Logout' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.setViewportSize(wide)
  await expect(top(page).getByRole('link', { name: 'Login' })).toBeVisible()
  expect(await cookies(page)).toEqual([])
})

test('a team member sees the account and logs out on the dealer\'s website, and stays there', async ({ page }) => {
  await login(page, A, '9000000012')
  await page.goto(`${A}/app/login`)
  await expect(page).toHaveURL(`${A}/app`)
  for (const next of ['https://evil.example/', '/app/login']) { await page.goto(`${A}/app/login?next=${next}`); await expect(page).toHaveURL(`${A}/app`) }
  await page.goto(`${A}/plots`)
  await expect(top(page).getByRole('link', { name: 'Mera account' })).toHaveAttribute('href', '/app')
  await expect(top(page).getByRole('button', { name: 'Logout' })).toBeVisible()
  await page.setViewportSize(phone)
  const bar = page.getByRole('navigation', { name: 'Menu' })
  await expect(bar.getByRole('link', { name: 'Mera account' })).toBeVisible()
  await bar.getByRole('button', { name: 'Menu' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Logout' }).click()
  await expect(page).toHaveURL(`${A}/`)
  await expect(bar.getByRole('link', { name: 'Login' })).toBeVisible()
  expect(await cookies(page)).toEqual([])
})

test('a public page for somebody logged in is never kept by a shared cache', async ({ browser, request }) => {
  const owner = await open(browser, 'ownerA')
  expect((await owner.goto(A))!.headers()['cache-control']).toContain('no-store')
  // A login that is no longer good shows the ordinary website.
  const stale = await get(request, A, { cookie: 'sb-x-auth-token=base64-bm9uc2Vuc2U' })
  expect(stale.status()).toBe(200)
})
