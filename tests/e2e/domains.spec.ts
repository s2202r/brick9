import { expect, test, type Page } from '@playwright/test'
import sharp from 'sharp'
import { A, B, get, open } from './helpers'

const dns = (path: string, host: string) => fetch(`http://localhost:3101/${path}`, { method: 'POST', body: JSON.stringify({ host }) })
const card = (page: Page, host: string) => page.getByRole('main').getByRole('listitem').filter({ has: page.getByRole('heading', { name: host, exact: true }) })
async function connect(page: Page, host: string) {
  await page.getByLabel('Domain', { exact: true }).fill(host)
  await page.getByRole('button', { name: 'Domain jodein' }).click()
}

test('an owner connects a domain: DNS lines, checking, live, main and removal', async ({ browser, request }) => {
  const owner = await open(browser, 'ownerA')
  owner.on('dialog', (d) => void d.accept())
  await owner.goto(`${A}/app/settings/domain`)

  await connect(owner, 'https://www.naya-namuna.example/')
  await expect(owner.getByText('Domain jud gaya.', { exact: false })).toBeVisible()
  const www = card(owner, 'www.naya-namuna.example')
  const bare = card(owner, 'naya-namuna.example')
  await expect(www.getByText('DNS baaki hai')).toBeVisible()
  await expect(www).toContainText('CNAME')
  await expect(www).toContainText('abc.dns.example.')
  // The bare name comes along, with the provider's first choice of address.
  await expect(bare).toContainText('192.0.2.1')
  await expect(bare).not.toContainText('192.0.2.2')

  await www.getByRole('button', { name: 'Abhi check karein' }).click()
  await expect(www.getByText('DNS abhi nahi mila.', { exact: false })).toBeVisible()
  expect((await get(request, 'http://www.naya-namuna.example/')).status()).toBe(404)
  await dns('dns-ready', 'www.naya-namuna.example')
  await www.getByRole('button', { name: 'Abhi check karein' }).click()
  await expect(www.getByText('Chalu hai', { exact: true })).toBeVisible()
  // A second address sends visitors to the main one.
  const second = await get(request, 'http://www.naya-namuna.example/plots')
  expect([second.status(), second.headers().location]).toEqual([308, expect.stringContaining('//namuna.localhost')])

  await dns('dns-broken', 'www.naya-namuna.example')
  await www.getByRole('button', { name: 'Abhi check karein' }).click()
  await expect(www.getByText('Is domain ki DNS badal gayi hai.', { exact: false })).toBeVisible()
  await expect(www.getByText('Chalu hai', { exact: true })).toBeVisible()

  for (const host of [www, bare]) { await host.getByRole('button', { name: 'Hatayein' }).click(); await expect(host).toHaveCount(0) }
  // The address in use has no remove button.
  await expect(card(owner, 'namuna.localhost').getByRole('button', { name: 'Hatayein' })).toHaveCount(0)
})

test('ownership proof, refusals and faults are explained', async ({ browser }) => {
  const owner = await open(browser, 'partner')
  owner.on('dialog', (d) => void d.accept())
  await owner.goto(`${B}/app/settings/domain`)
  await connect(owner, 'plots.held-name.example')
  const held = card(owner, 'plots.held-name.example')
  await expect(held).toContainText('TXT')
  await expect(held).toContainText('_vercel')
  await dns('dns-ready', 'plots.held-name.example')
  await held.getByRole('button', { name: 'Abhi check karein' }).click()
  await expect(held.getByText('Chalu hai', { exact: true })).toBeVisible()
  for (const [host, words] of [['not a domain', 'Domain aise likhein'], ['udaharan.localhost', 'Domain aise likhein'], ['taken-name.example', 'kisi aur account mein'], ['down-name.example', 'Abhi check nahi ho paya']] as const) {
    await connect(owner, host)
    await expect(owner.getByText(words, { exact: false }).last(), host).toBeVisible()
  }
  await expect(card(owner, 'taken-name.example')).toHaveCount(0)
})

test('only an owner can open the website settings', async ({ browser }) => {
  const manager = await open(browser, 'managerA')
  for (const page of ['domain', 'brand', 'public-page']) {
    await manager.goto(`${A}/app/settings/${page}`)
    await expect(manager.getByRole('heading', { name: 'Yeh aapke liye nahi hai' })).toBeVisible()
  }
})

test('an owner changes the look and words of the website', async ({ browser, request }) => {
  const owner = await open(browser, 'partner')
  await owner.goto(`${B}/app/settings/public-page`)
  await owner.getByLabel('Aapke baare mein').fill('Sample ke baare mein ek line.')
  await owner.getByLabel('WhatsApp number').fill('90000 00021')
  await owner.getByRole('button', { name: 'Save karein', exact: true }).click()
  await expect(owner.getByText('Save ho gaya')).toBeVisible()
  await owner.goto(`${B}/app/settings/brand`)
  const png = await sharp({ create: { width: 60, height: 40, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).png().toBuffer()
  await owner.getByLabel('Logo', { exact: true }).setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: png })
  await expect(owner.getByText('1 file taiyaar')).toBeVisible()
  await owner.getByRole('button', { name: 'Save karein', exact: true }).click()
  await expect(owner.getByLabel('Logo hatayein')).toBeVisible()
  const html = await (await get(request, `${B}/`)).text()
  expect(html).toContain('Sample ke baare mein ek line.')
  expect(html).toContain('/media/logo/480')
  const logo = await get(request, `${B}/media/logo/480`)
  expect(logo.headers()['content-type']).toBe('image/webp')
  // A see-through logo stays see-through.
  expect((await sharp(await logo.body()).stats()).isOpaque).toBe(false)
  // Another dealer's address does not serve it.
  expect((await get(request, `${A}/media/logo/480`)).status()).toBe(404)
  expect((await get(request, `${B}/media/logo/999`)).status()).toBe(404)
})
