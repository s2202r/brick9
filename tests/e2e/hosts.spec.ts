import { expect, test } from '@playwright/test'
import { A, B, get, PLATFORM, state } from './helpers'

test('each hostname shows its own brand, and an unknown one shows nothing', async ({ page }) => {
  await page.goto(A)
  await expect(page.getByText('Namuna Plots').first()).toBeVisible()
  await expect(page.locator('body')).not.toContainText('Udaharan')
  await page.goto(B)
  await expect(page.getByText('Udaharan Bhoomi').first()).toBeVisible()
  await expect(page.locator('body')).not.toContainText('Namuna')
  const unknown = await page.goto('http://nobody.localhost:3100/')
  expect(unknown?.status()).toBe(404)
  await expect(page.getByRole('heading', { name: 'Yeh site nahi mili' })).toBeVisible()
})

test('a visitor cannot choose the tenant', async ({ request }) => {
  const spoofed = await get(request, A, { 'x-tenant-id': '50000000-0000-4000-8000-00000000000b', 'x-site': 'udaharan.localhost', 'x-forwarded-host': 'udaharan.localhost' })
  const html = await spoofed.text()
  expect(html).toContain('Namuna Plots')
  expect(html).not.toContain('Udaharan')
  for (const path of ['/t/udaharan.localhost', '/t/udaharan.localhost/app/login', '/platform', '/platform/admin/login', '/%74/udaharan.localhost']) {
    expect((await get(request, A + path)).status(), path).toBe(404)
  }
  expect((await get(request, `${A}/admin/locations`)).status()).toBe(404)
  expect((await get(request, `${PLATFORM}/app`)).status()).toBe(404)
})

test('sample and preview sites ask not to be indexed, and private pages are not cached', async ({ request }) => {
  expect((await get(request, 'http://namuna.preview.localhost:3100/')).headers()['x-robots-tag']).toContain('noindex')
  expect((await get(request, `${A}/app/login`)).headers()['cache-control']).toContain('no-store')
})

test('design screens are closed in a production build', async ({ request }) => {
  expect((await get(request, `${A}/design/plot`)).status()).toBe(404)
})

test('the SMS hook refuses unsigned calls', async ({ request }) => {
  const response = await request.post(`${PLATFORM}/api/hooks/send-sms`, { data: { user: { phone: '919000000011' }, sms: { otp: '123456' } } })
  expect(response.status()).toBe(401)
})

test.describe('a login belongs to one hostname', () => {
  test.use({ storageState: state('ownerA') })
  test('owner of A is not logged in on B', async ({ page, context }) => {
    await page.goto(`${A}/app/team`)
    await expect(page.getByRole('heading', { name: 'Team', exact: true })).toBeVisible()
    await page.goto(`${B}/app/team`)
    await expect(page).toHaveURL(/udaharan.*login/)
    for (const cookie of (await context.cookies()).filter((c) => c.name !== 'lang')) {
      expect(cookie.domain).toBe('namuna.localhost')
      expect(cookie.httpOnly).toBe(true)
    }
  })
})

test.describe('one person, two roles', () => {
  test.use({ storageState: state('partner') })
  test('agent in A, owner in B', async ({ page }) => {
    await page.goto(`${A}/app/team`)
    await expect(page.getByRole('heading', { name: 'Yeh aapke liye nahi hai' })).toBeVisible()
    await page.goto(`${A}/app/profile`)
    await expect(page.getByText('Agent · Namuna Plots')).toBeVisible()
    await page.goto(`${B}/app/team`)
    await expect(page.getByRole('heading', { name: 'Team', exact: true })).toBeVisible()
    await expect(page.locator('main')).not.toContainText('Sample Manager')
  })
})
