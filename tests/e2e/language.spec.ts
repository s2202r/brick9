import { expect, test } from '@playwright/test'
import { A, B, login, open } from './helpers'

test('a visitor and a team member can each read in their own language', async ({ browser }) => {
  const visitor = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage()
  await visitor.goto(`${A}/`)
  await expect(visitor.locator('html')).toHaveAttribute('lang', 'en')
  for (const [name, code, login] of [['हिन्दी', 'hi', 'मालिक और टीम लॉगिन'], ['English', 'en', 'Owner and team login'], ['ગુજરાતી', 'gu', null]] as const) {
    await visitor.goto(`${A}/app/login`)
    await visitor.getByRole('button', { name: /(Bhasha|भाषा|Language|ભાષા): / }).click()
    await visitor.getByRole('button', { name, exact: true }).click()
    await expect(visitor.getByRole('dialog')).toHaveCount(0)
    await expect(visitor.locator('html')).toHaveAttribute('lang', code)
    if (login) await expect(visitor.getByRole('heading', { name: login })).toBeVisible()
  }
  // Remembered on this phone, for this broker only.
  await visitor.reload()
  await expect(visitor.locator('html')).toHaveAttribute('lang', 'gu')
  await visitor.goto(`${B}/app/login`)
  await expect(visitor.locator('html')).toHaveAttribute('lang', 'en')

  const agent = await open(browser, 'agentA')
  await agent.goto(`${A}/app/profile`)
  await agent.getByRole('button', { name: /^Bhasha: / }).first().click()
  await agent.getByRole('button', { name: 'हिन्दी', exact: true }).click()
  await expect(agent.getByText('आपकी कमाई')).toBeVisible()
  await agent.goto(`${A}/app/leads/new`)
  await agent.getByRole('button', { name: 'लीड सेव करें' }).click()
  await agent.getByLabel('खरीदार का मोबाइल नंबर').fill('123')
  await agent.getByLabel('खरीदार का नाम').fill('X')
  await agent.getByLabel('क्या देखना है').selectOption({ index: 1 })
  await agent.getByRole('button', { name: 'लीड सेव करें' }).click()
  await expect(agent.getByText('सही मोबाइल नंबर लिखें।')).toBeVisible()
})

test('the language of the team app follows the person to another phone', async ({ browser }) => {
  const first = await open(browser, 'partner')
  await first.goto(`${B}/app`)
  await first.getByRole('button', { name: /^Bhasha: / }).first().click()
  await first.getByRole('button', { name: 'मराठी', exact: true }).click()
  await expect(first.locator('html')).toHaveAttribute('lang', 'mr')
  await expect(first.getByRole('dialog')).toHaveCount(0)
  await first.waitForTimeout(5_500) // one code per number every 5 seconds
  const second = await (await browser.newContext()).newPage()
  await login(second, B, '9000000021')
  await expect(second.locator('html')).toHaveAttribute('lang', 'mr')
})
