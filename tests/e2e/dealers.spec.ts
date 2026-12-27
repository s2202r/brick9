import { expect, test } from '@playwright/test'
import { A, get, open, PLATFORM } from './helpers'

test('a visitor finds a dealer by place, by search and by property', async ({ page }) => {
  await page.goto(PLATFORM)
  await page.getByRole('searchbox').fill('dehra')
  await page.getByRole('button', { name: 'Dhoondhein' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Khoj: dehra')
  await page.getByRole('main').getByRole('link', { name: /City · Dehradun, Uttarakhand/ }).click()
  await expect(page).toHaveURL(`${PLATFORM}/dealers/uttarakhand/dehradun/dehradun`)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Dehradun ke property dealers')
  await expect(page.getByRole('main').getByRole('link', { name: 'Namuna Plots' })).toHaveAttribute('href', A)
  await expect(page.getByRole('link', { name: 'Udaharan Bhoomi' })).toHaveCount(0)

  await page.getByRole('link', { name: /^Properties/ }).click()
  await expect(page).toHaveURL(/show=properties/)
  const first = page.getByRole('main').getByRole('listitem').filter({ has: page.getByRole('heading', { level: 3 }) }).first()
  await expect(first).toContainText('Namuna Plots')
  await first.getByRole('link').click()
  await expect(page).toHaveURL(new RegExp(`^${A}/dehradun/`))
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

  await page.goto(`${PLATFORM}/dealers`)
  await page.getByRole('link', { name: /^Madhya Pradesh/ }).click()
  await expect(page.getByRole('link', { name: 'Udaharan Bhoomi' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Namuna Plots' })).toHaveCount(0)
})

test('the dealer list stays on the platform and answers 404 for no place', async ({ request }) => {
  for (const [url, status] of [[`${PLATFORM}/dealers/nowhere`, 404], [`${PLATFORM}/dealers/uttarakhand`, 200], [`${A}/dealers`, 404], [`${A}/dealers/uttarakhand`, 404]] as const) expect((await get(request, url)).status(), url).toBe(status)
})

test('the admin verifies a dealer, buyers see what was checked, and the owner can leave the list', async ({ browser, page }) => {
  const admin = await open(browser, 'admin')
  await admin.goto(`${PLATFORM}/admin/tenants`)
  await admin.getByRole('link', { name: /Udaharan Bhoomi/ }).click()
  const tick = async (on: boolean) => {
    await admin.getByRole('button', { name: 'Verify', exact: true }).click()
    await admin.getByLabel('owner ki pehchaan').setChecked(on)
    await admin.getByRole('button', { name: 'Save karein' }).click()
    await expect(admin.getByRole('dialog')).toHaveCount(0)
  }
  await tick(true)
  await expect(admin.getByText('Verified', { exact: true })).toBeVisible()
  await page.goto(`${PLATFORM}/dealers?verified=1`)
  const card = page.getByRole('main').getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'Udaharan Bhoomi' }) })
  await expect(card).toContainText('owner ki pehchaan')
  await tick(false)
  await page.reload()
  await expect(card).toHaveCount(0)

  const owner = await open(browser, 'ownerA')
  const listed = page.getByRole('main').getByRole('link', { name: 'Namuna Plots' })
  for (const on of [false, true]) {
    await owner.goto(`${A}/app/settings/public-page`)
    await owner.getByRole('button', { name: on ? 'Mera business dealer list mein dikhayein' : 'Mera business dealer list se hatayein' }).click()
    await expect(owner.getByRole('button', { name: on ? 'Mera business dealer list se hatayein' : 'Mera business dealer list mein dikhayein' })).toBeVisible()
    await page.goto(`${PLATFORM}/dealers`)
    await expect(listed).toHaveCount(on ? 1 : 0)
  }
})
