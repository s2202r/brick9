import { createHmac } from 'node:crypto'
import { expect, test } from '@playwright/test'
import { A, open, PLATFORM } from './helpers'

const sign = (body: string, secret = 'dGVzdC1zZWNyZXQtZm9yLWVtYWlsLWhvb2s=') => {
  const [id, at] = ['msg_1', String(Math.floor(Date.now() / 1000))]
  return { 'webhook-id': id, 'webhook-timestamp': at, 'webhook-signature': `v1,${createHmac('sha256', Buffer.from(secret, 'base64')).update(`${id}.${at}.${body}`).digest('base64')}`, 'content-type': 'application/json' }
}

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

  const body = JSON.stringify({ user: { email: 'someone@example.com' }, email_data: { token: '482913', email_action_type: 'magiclink' } })
  const hook = (text: string, headers: Record<string, string>) => request.post(`${PLATFORM}/api/hooks/send-email`, { data: text, headers })
  expect((await hook(body, sign(body, 'd3Jvbmctc2VjcmV0LXdyb25nLXNlY3JldA=='))).status()).toBe(401)
  expect((await hook(body, sign(body))).status(), 'no email company yet').toBe(502)

  await email.getByLabel('API key').fill('mail-key-00001234')
  await email.getByLabel('Sender email address').fill('login@example.com')
  await email.getByLabel('Sender name').fill('Sample')
  await email.getByRole('button', { name: 'Save karein' }).click()
  await expect(email.getByText('Connected', { exact: true })).toBeVisible()
  expect((await hook(body, sign(body))).status()).toBe(200)
  const recovery = body.replace('magiclink', 'recovery')
  expect((await hook(recovery, sign(recovery))).status()).toBe(400)
  const log = (await (await request.get('http://localhost:3102/log')).json()) as { provider?: string; key?: string; subject?: string }[]
  expect(log.find((x) => x.provider?.includes('msg91'))).toMatchObject({ key: 'good-key-00009876', provider: expect.stringContaining('mobile=919820000099') })
  expect(log.find((x) => x.provider?.includes('brevo'))).toMatchObject({ key: 'mail-key-00001234', subject: '482913 is your login code' })

  admin.on('dialog', (d) => void d.accept())
  for (const section of [sms, email]) {
    await section.getByRole('button', { name: 'Switch off' }).click()
    await expect(section.getByText('Switched off')).toBeVisible()
  }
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
