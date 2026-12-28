import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { A, B, get, open } from './helpers'

const menu = (page: Page) => page.locator('#site-menu')
const openMenu = async (page: Page) => { await expect(async () => { await page.getByRole('banner').getByRole('button', { name: 'Menu', exact: true }).click(); await expect(menu(page)).toBeVisible({ timeout: 1000 }) }).toPass() }
const send = async (page: Page, button: string) => {
  await page.getByRole('checkbox').check()
  await page.waitForTimeout(3_000) // the bot check refuses a form that is sent at once
  await page.getByRole('button', { name: button }).click()
  await expect(page.getByText('Mil gaya', { exact: true })).toBeVisible()
}

test('the owner fills the menu, and empty or switched off pages stay away', async ({ browser, page, request }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  const owner = await open(browser, 'ownerA')
  await page.goto(`${A}/`)
  await openMenu(page)
  await expect(menu(page).getByRole('link', { name: 'EMI calculator' })).toBeVisible()
  await expect(menu(page).getByRole('link', { name: 'Career' })).toHaveCount(0)
  expect((await get(request, `${A}/careers`)).status()).toBe(404)

  await owner.goto(`${A}/app/settings/pages`)
  await owner.getByRole('button', { name: 'Naukri jodein' }).click()
  await owner.getByLabel('Naukri ka naam').fill('Sample site agent')
  await owner.getByLabel('Kaam, salary').fill('Sample work')
  await owner.getByRole('dialog').getByRole('button', { name: 'Save karein' }).click()
  await expect(owner.getByText('Sample site agent')).toBeVisible()
  await owner.getByRole('button', { name: 'Testimonial jodein' }).click()
  await owner.getByLabel('Customer ka naam').fill('Sample Customer')
  await owner.getByLabel('Customer ne kya kaha').fill('Sample words')
  await owner.getByLabel('Yeh asli customer ki baat hai').check()
  await owner.getByRole('dialog').getByRole('button', { name: 'Save karein' }).click()
  await expect(owner.getByText('Sample words')).toBeVisible()
  await owner.getByLabel('EMI calculator').uncheck()
  await owner.getByRole('button', { name: 'Save karein' }).click()
  await expect.poll(async () => (await get(request, `${A}/emi-calculator`)).status()).toBe(404)

  await page.goto(`${A}/`)
  await openMenu(page)
  await expect(menu(page).getByRole('link', { name: 'EMI calculator' })).toHaveCount(0)
  await menu(page).getByRole('link', { name: 'Testimonials' }).click()
  await expect(page.getByText('Sample words')).toBeVisible()
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations.map((v) => v.id)).toEqual([])
  await openMenu(page)
  await menu(page).getByRole('link', { name: 'Career' }).click()
  await page.getByRole('button', { name: /^Apply karein/ }).click()
  await page.getByLabel('Aapka naam').fill('Sample Applicant')
  await page.getByLabel('mobile number', { exact: false }).fill('9811100001')
  await send(page, 'Application bhejein')
  // The other dealer's site has none of it.
  expect((await get(request, `${B}/testimonials`)).status()).toBe(404)

  await owner.goto(`${A}/app/enquiries`)
  await expect(owner.getByRole('listitem').filter({ hasText: 'Sample Applicant' })).toContainText('Sample site agent')

  await owner.goto(`${A}/app/settings/pages`)
  await owner.getByLabel('EMI calculator').check()
  await owner.getByRole('button', { name: 'Save karein' }).click()
  await expect.poll(async () => (await get(request, `${A}/emi-calculator`)).status()).toBe(200)
})

test('a requirement reaches the owner and becomes a lead, and an agent does not see it', async ({ browser, page }) => {
  await page.goto(`${A}/post-requirement`)
  await page.getByLabel('Property ka type').selectOption('plot')
  await page.getByLabel('Budget (lakh)').fill('45')
  await page.getByLabel('Aapka naam').fill('Sample Seeker')
  await page.getByLabel('mobile number', { exact: false }).fill('9811100002')
  await send(page, 'Requirement bhejein')

  const agent = await open(browser, 'agentA')
  await agent.goto(`${A}/app/enquiries`)
  await expect(agent.getByText('Sample Seeker')).toHaveCount(0)
  const owner = await open(browser, 'ownerA')
  await owner.goto(`${A}/app/enquiries`)
  const card = owner.getByRole('listitem').filter({ hasText: 'Sample Seeker' })
  await expect(card).toContainText('₹45 lakh')
  await card.getByRole('button', { name: 'Lead banayein' }).click()
  await owner.getByRole('dialog').getByLabel('Area').selectOption({ label: 'Kalyanpur' })
  await owner.getByRole('dialog').getByRole('button', { name: 'Lead banayein' }).click()
  await expect(owner.getByRole('dialog')).toHaveCount(0)
  await owner.goto(`${A}/app/leads`)
  await expect(owner.getByText('Sample Seeker').first()).toBeVisible()
})

test('a property to sell is sent, and the two calculators count', async ({ page }) => {
  await page.goto(`${B}/post-property`)
  await page.getByLabel('Aapka naam').fill('Sample Seller')
  await page.getByLabel('mobile number', { exact: false }).fill('9811100003')
  await send(page, 'Property bhejein')
  await page.goto(`${B}/emi-calculator`)
  await page.getByRole('spinbutton', { name: 'Loan (lakh)' }).fill('10')
  await page.getByRole('spinbutton', { name: 'Byaaj dar' }).fill('12')
  await page.getByRole('spinbutton', { name: 'Saal', exact: true }).fill('1')
  await expect(page.getByText('₹88,849')).toBeVisible()
  await page.goto(`${B}/area-converter`)
  await page.getByLabel('Size').fill('10')
  await expect(page.getByRole('term').filter({ hasText: 'sq m' })).toBeVisible()
})
