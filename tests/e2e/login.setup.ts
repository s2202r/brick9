import { test as setup } from '@playwright/test'
import { A, B, login, PLATFORM, state } from './helpers'

const people = [
  ['admin', PLATFORM, '90000 00001', '/admin/login'],
  ['ownerA', A, '09000000011', '/app/login'],
  ['managerA', A, '+91 9000000012', '/app/login'],
  ['agentA', A, '9000000013', '/app/login'],
] as const

for (const [name, origin, phone, path] of people) {
  setup(`log in ${name}`, async ({ page }) => {
    await login(page, origin, phone, path)
    await page.context().storageState({ path: state(name) })
  })
}

// The same person on both tenants, in one browser.
setup('log in partner on A and B', async ({ page }) => {
  await login(page, A, '9000000021')
  await page.waitForTimeout(5_500) // one code per number every 5 seconds
  await login(page, B, '9000000021')
  await page.context().storageState({ path: state('partner') })
})
