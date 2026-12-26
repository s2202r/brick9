import { expect, test } from '@playwright/test'
import { A, login, state } from './helpers'

test('an invite works once, for the invited number only', async ({ browser }) => {
  const owner = await (await browser.newContext({ storageState: state('ownerA') })).newPage()
  await owner.goto(`${A}/app/team`)
  await owner.getByRole('button', { name: 'Invite karein' }).click()
  await owner.getByLabel('Naam').fill('Naya Agent')
  await owner.getByLabel('Mobile number').fill('9000000031')
  await owner.getByRole('button', { name: 'Link banayein' }).click()
  const link = await owner.getByLabel('Link').inputValue()
  expect(link).toMatch(/^http:\/\/namuna\.localhost:3100\/app\/invite\/.{40,}/)
  await expect(owner.getByRole('link', { name: 'WhatsApp par bhejein' })).toHaveAttribute('href', /wa\.me\/919000000031/)

  // Someone already in the team opens the forwarded link.
  const other = await (await browser.newContext({ storageState: state('agentA') })).newPage()
  await other.goto(link)
  await other.getByRole('button', { name: 'Team mein judein' }).click()
  await expect(other.getByRole('alert').filter({ hasText: 'kisi aur number' })).toBeVisible()

  const invited = await (await browser.newContext()).newPage()
  await login(invited, '', '9000000031', link)
  await invited.getByRole('button', { name: 'Team mein judein' }).click()
  await expect(invited.getByText('Namaste, Naya Agent')).toBeVisible()
  await invited.goto(link)
  await invited.getByRole('button', { name: 'Team mein judein' }).click()
  await expect(invited.getByRole('alert').filter({ hasText: 'pehle istemal' })).toBeVisible()

  // The owner switches the new agent off, and access ends at once.
  await owner.goto(`${A}/app/team`)
  await owner.getByRole('button', { name: 'Badlein: Naya Agent' }).click()
  await owner.getByLabel('Login').selectOption('disabled')
  await owner.getByRole('button', { name: 'Save karein' }).click()
  await expect(owner.getByText('Save ho gaya')).toBeVisible()
  await invited.goto(`${A}/app`)
  await expect(invited.getByText('team mein nahi hai')).toBeVisible()
})

test('login says the same thing for a stranger, and refuses a wrong code', async ({ page }) => {
  await page.goto(`${A}/app/login`)
  await page.getByLabel('Mobile number').fill('12345')
  await page.getByRole('button', { name: 'Code bhejein' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'Sahi mobile number' })).toBeVisible()
  await expect(page.getByLabel('Mobile number')).toHaveValue('12345')
  await page.getByLabel('Mobile number').fill('9811111111')
  await page.getByRole('button', { name: 'Code bhejein' }).click()
  await expect(page.getByText('Agar +919811111111 is team mein hai')).toBeVisible()
  await page.getByLabel('6 ank ka code').fill('123456')
  await page.getByRole('button', { name: 'Login karein' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'Code galat' })).toBeVisible()
})

test('the last owner cannot step down', async ({ browser }) => {
  const page = await (await browser.newContext({ storageState: state('ownerA') })).newPage()
  await page.goto(`${A}/app/team`)
  await page.getByRole('button', { name: 'Badlein: Sample Owner' }).click()
  await page.getByLabel('Role').selectOption('agent')
  await page.getByRole('button', { name: 'Save karein' }).click()
  await expect(page.getByText('Kam se kam ek owner')).toBeVisible()
})
