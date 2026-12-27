import { expect, test } from '@playwright/test'
import { get, open, PLATFORM } from './helpers'

/* Making an address the main one is not done here: it would send the visitors of every other test there too. The rule is a unit test. */
test('the platform admin changes the name and connects a web address', async ({ browser, request }) => {
  const admin = await open(browser, 'admin')
  admin.on('dialog', (d) => void d.accept())
  await admin.goto(`${PLATFORM}/admin`)
  await admin.getByRole('link', { name: 'Name and web address' }).click()
  const name = admin.getByLabel('Platform name')
  const before = await name.inputValue()
  for (const next of ['Sample New Name', before]) {
    await name.fill(next)
    await admin.getByRole('button', { name: 'Save name' }).click()
    await expect(admin.getByText('Save ho gaya')).toBeVisible()
    const html = await (await get(request, `${PLATFORM}/terms`)).text()
    expect(html).toContain(next)
    await admin.reload()
    await expect(name).toHaveValue(next)
  }

  const card = (host: string) => admin.getByRole('main').getByRole('listitem').filter({ has: admin.getByRole('heading', { name: host, exact: true }) })
  const connect = async (host: string) => { await admin.getByLabel('Domain', { exact: true }).fill(host); await admin.getByRole('button', { name: 'Domain jodein' }).click() }
  await connect('namuna.localhost')
  await expect(admin.getByText('Domain aise likhein', { exact: false })).toBeVisible()
  await connect('www.our-platform.example')
  const www = card('www.our-platform.example')
  await expect(www).toContainText('abc.dns.example.')
  await expect(card('our-platform.example')).toContainText('192.0.2.1')
  await expect(www.getByRole('button', { name: 'Main banayein' })).toHaveCount(0)
  expect((await get(request, 'http://www.our-platform.example/')).status()).toBe(404)

  await fetch('http://localhost:3101/dns-ready', { method: 'POST', body: JSON.stringify({ host: 'www.our-platform.example' }) })
  await www.getByRole('button', { name: 'Abhi check karein' }).click()
  await expect(www.getByRole('button', { name: 'Main banayein' })).toBeVisible()
  // The new address opens the same website and admin login, and still nothing internal.
  for (const [path, status] of [['/', 200], ['/admin/login', 200], ['/app', 404], ['/platform', 404]] as const) expect((await get(request, `http://www.our-platform.example${path}`)).status(), path).toBe(status)

  for (const host of ['www.our-platform.example', 'our-platform.example']) { await card(host).getByRole('button', { name: 'Hatayein' }).click(); await expect(card(host)).toHaveCount(0) }
  await expect(card('localhost').getByText('Main', { exact: true })).toBeVisible()
})
