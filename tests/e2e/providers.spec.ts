import { expect, test } from '@playwright/test'
import { A, open, PLATFORM } from './helpers'

// One after the other: a saved email key changes who sends everybody's codes.
test.describe.configure({ mode: 'serial' })

test('the admin pastes a key, tests it, and codes go out with it', async ({ browser, request }) => {
  const admin = await open(browser, 'admin')
  await admin.goto(`${PLATFORM}/admin/integrations`)
  const card = (title: string) => admin.locator('section', { has: admin.getByRole('heading', { name: title }) })
  const [sms, email] = [card('Login codes by SMS'), card('Login codes by email')]

  await sms.getByLabel('API key').fill('bad-key-000000001')
  await sms.getByLabel('Template ID or name').fill('tmpl_1')
  await sms.getByRole('button', { name: 'Save karein' }).click()
  await expect(sms.getByText('Connected', { exact: true })).toBeVisible()
  await sms.getByLabel('Test on this mobile number').fill('9820000099')
  await sms.getByRole('button', { name: 'Send a test code' }).click()
  await expect(sms.getByRole('alert')).toContainText('Invalid authkey ***')
  await sms.getByLabel('API key').fill('good-key-00009876')
  await sms.getByRole('button', { name: 'Save karein' }).click()
  await expect(sms.getByPlaceholder('•••••••• 9876')).toBeVisible()
  expect(await admin.content()).not.toContain('good-key')
  await sms.getByLabel('Test on this mobile number').fill('9820000099')
  await sms.getByRole('button', { name: 'Send a test code' }).click()
  await expect(sms.getByText('The provider accepted it', { exact: false })).toBeVisible()

  await email.getByLabel('API key').fill('mail-key-00001234')
  await email.getByLabel('Sender email address').fill('login@example.com')
  await email.getByLabel('Sender name').fill('Sample')
  await email.getByRole('button', { name: 'Save karein' }).click()
  await expect(email.getByText('Connected', { exact: true })).toBeVisible()

  // Someone new signs up with their email, and the code comes from that company.
  const person = await (await browser.newContext()).newPage()
  await person.goto(`${PLATFORM}/signup`)
  if (await person.getByRole('button', { name: 'Email se login karein' }).isVisible()) await person.getByRole('button', { name: 'Email se login karein' }).click()
  await person.getByLabel('Email').fill('new.dealer@example.com')
  await person.waitForTimeout(3_000) // the bot check refuses a form that is sent at once
  await person.getByRole('button', { name: 'Code bhejein' }).click()
  await expect(person.getByLabel('6 ank ka code')).toBeVisible()
  const log = (await (await request.get('http://localhost:3102/log')).json()) as { provider?: string; key?: string; subject?: string }[]
  expect(log.find((x) => x.provider?.includes('msg91'))).toMatchObject({ key: 'good-key-00009876', provider: expect.stringContaining('mobile=919820000099') })
  expect(log.find((x) => x.provider?.includes('brevo'))).toMatchObject({ key: 'mail-key-00001234', subject: expect.stringMatching(/^\d{6} is your login code$/) })
  await person.getByLabel('6 ank ka code').fill(log.find((x) => x.provider?.includes('brevo'))!.subject!.slice(0, 6))
  await person.getByRole('button', { name: 'Login karein' }).click()
  await expect(person).toHaveURL(/onboarding/)

  // A manager who logs in with a phone number adds an email address, and logs in with it.
  const manager = await open(browser, 'managerA')
  await manager.goto(`${A}/app/profile`)
  await manager.getByRole('button', { name: 'Email jodein' }).click()
  await manager.getByLabel('Email').fill('Manager.A@example.com')
  await manager.getByRole('button', { name: 'Code bhejein' }).click()
  await expect(manager.getByLabel('6 ank ka code')).toBeVisible()
  const lastCode = async () => ((await (await request.get('http://localhost:3102/log')).json()) as { provider?: string; subject?: string }[]).filter((x) => x.provider?.includes('brevo')).at(-1)!.subject!.slice(0, 6)
  const code = await lastCode()
  await manager.getByLabel('6 ank ka code').fill(code === '000000' ? '111111' : '000000')
  await manager.getByRole('button', { name: 'Save karein' }).click()
  await expect(manager.getByRole('alert').filter({ hasText: /code/i })).toBeVisible()
  await manager.getByLabel('6 ank ka code').fill(code)
  await manager.getByRole('button', { name: 'Save karein' }).click()
  await expect(manager.getByText('manager.a@example.com')).toBeVisible()
  await expect(manager.getByRole('button', { name: 'Email badlein' })).toBeVisible()
  const again = await (await browser.newContext()).newPage()
  await again.goto(`${A}/app/login`)
  if (await again.getByRole('button', { name: 'Email se login karein' }).isVisible()) await again.getByRole('button', { name: 'Email se login karein' }).click()
  await again.getByLabel('Email').fill('manager.a@example.com')
  await again.getByRole('button', { name: 'Code bhejein' }).click()
  await expect(again.getByLabel('6 ank ka code')).toBeVisible()
  await again.getByLabel('6 ank ka code').fill(await lastCode())
  await again.getByRole('button', { name: 'Login karein' }).click()
  await expect(again).toHaveURL(/\/app$/)

  admin.on('dialog', (d) => void d.accept())
  for (const section of [sms, email]) {
    await section.getByRole('button', { name: 'Switch off' }).click()
    await expect(section.getByText('Switched off')).toBeVisible()
  }
})

test('the key for domains is tried before it is kept', async ({ browser }) => {
  const admin = await open(browser, 'admin')
  await admin.goto(`${PLATFORM}/admin/integrations`)
  const card = admin.locator('section', { has: admin.getByRole('heading', { name: 'Domains (Vercel)' }) })
  await card.getByLabel('Vercel token').fill('wrong-hosting-key')
  await card.getByRole('button', { name: 'Save karein' }).click()
  await expect(card.getByRole('alert')).toContainText('Vercel refused this token')
  await card.getByLabel('Vercel token').fill('test-hosting-key')
  await card.getByRole('button', { name: 'Save karein' }).click()
  await expect(card.getByText('Connected', { exact: true })).toBeVisible()
  expect(await admin.content()).not.toContain('test-hosting-key')
  const owner = await open(browser, 'ownerA')
  await owner.goto(`${A}/app/settings/domain`)
  await expect(owner.getByRole('button', { name: 'Domain jodein' })).toBeVisible()
})

test('an invite by email, and a login with the code that arrives', async ({ browser, request }) => {
  const owner = await open(browser, 'ownerA')
  await owner.goto(`${A}/app/team`)
  await owner.getByRole('button', { name: 'Invite karein' }).click()
  await owner.getByLabel('Naam').fill('Email Agent')
  await owner.getByLabel('Login kaise karenge').selectOption('email')
  await owner.getByLabel('Email', { exact: true }).fill('Email.Agent@example.com')
  await owner.getByRole('button', { name: 'Link banayein' }).click()
  const link = await owner.getByLabel('Link').inputValue()

  const person = await (await browser.newContext()).newPage()
  await person.goto(link)
  await person.getByRole('button', { name: 'Email se login karein' }).click()
  await person.getByLabel('Email').fill('email.agent@example.com')
  await person.getByRole('button', { name: 'Code bhejein' }).click()
  await expect(person.getByLabel('6 ank ka code')).toBeVisible()
  let code = ''
  await expect.poll(async () => {
    const { messages } = (await (await request.get('http://127.0.0.1:54324/api/v1/search?query=to:email.agent@example.com')).json()) as { messages: { ID: string }[] }
    if (!messages[0]) return ''
    const { Text } = (await (await request.get(`http://127.0.0.1:54324/api/v1/message/${messages[0].ID}`)).json()) as { Text: string }
    return (code = /\b\d{6}\b/.exec(Text)?.[0] ?? '')
  }).not.toBe('')
  await person.getByLabel('6 ank ka code').fill(code)
  await person.getByRole('button', { name: 'Login karein' }).click()
  await person.getByRole('button', { name: 'Team mein judein' }).click()
  await expect(person.getByText('Namaste, Email Agent')).toBeVisible()
})
