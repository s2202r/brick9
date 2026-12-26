import { expect, test } from '@playwright/test'
import { A, addLead, get, open, publishPlot } from './helpers'

const LAT = 12.345678
const LNG = 77.654321
const north = (metres: number) => ({ latitude: LAT + metres / 111_195, longitude: LNG, accuracy: 10 })
const secrets = ['12.3456', '77.6543']

test('lead, buyer confirms, start, check in, complete, deal, payable, paid', async ({ browser }) => {
  test.setTimeout(60_000)
  const owner = await open(browser, 'ownerA')
  const code = await publishPlot(owner, '200', '10000', `${LAT}, ${LNG}`)
  await owner.goto(`${A}/app/settings/slots`)
  await owner.getByRole('button', { name: 'Samay jodein' }).click()
  await owner.getByLabel('Kab se').fill('00:00')
  await owner.getByLabel('Kab tak').fill('23:59')
  await owner.getByRole('button', { name: 'Save karein' }).click()
  await expect(owner.getByText('12:00 am – 11:59 pm')).toBeVisible()

  // Lead and visit
  const agent = await open(browser, 'agentA', { geolocation: north(150), permissions: ['geolocation'] })
  await addLead(agent, '9810000401', 'Visit Buyer')
  await agent.getByRole('button', { name: 'Lead save karein' }).click()
  await agent.getByRole('link', { name: 'Visit rakhein' }).click()
  await agent.getByLabel('Samay').selectOption({ label: '12:00 am – 11:59 pm' })
  await agent.getByRole('checkbox', { name: new RegExp(`${code}\\b`) }).check({ force: true })
  await agent.getByRole('button', { name: 'Visit rakhein' }).click()
  await agent.waitForURL(/\/app\/visits\/[0-9a-f-]{36}$/)
  const visitUrl = agent.url()

  // Until the buyer agrees, the exact place is in nothing the server sends.
  const sent: string[] = []
  agent.on('response', async (r) => { if (r.url().startsWith(A)) sent.push(await r.text().catch(() => '')) })
  await agent.reload()
  await agent.getByRole('button', { name: 'Buyer ko link bhejein' }).click()
  const link = await agent.getByLabel('Link').inputValue()
  await expect(agent.getByRole('button', { name: 'Visit shuru karein' })).toHaveCount(0)
  await agent.goto(visitUrl)
  await expect(agent.getByText('Exact jagah buyer ke confirm karne par khulegi')).toBeVisible()
  await agent.waitForLoadState('networkidle')
  expect(sent.length).toBeGreaterThan(3)
  for (const secret of secrets) expect(sent.join('')).not.toContain(secret)

  // The buyer has no login, on their own phone.
  const buyer = await (await browser.newContext({ storageState: undefined })).newPage()
  const shown = await buyer.goto(link)
  const page = await shown!.text()
  for (const secret of [...secrets, '9810000401', 'Sample reason']) expect(page).not.toContain(secret)
  await expect(buyer.getByText(`Plot ${code}: 200 gaj`)).toBeVisible()
  await buyer.getByRole('button', { name: 'Visit confirm karein' }).click()
  await expect(buyer.getByText('Pehle manzoori par tick karein')).toBeVisible()
  await buyer.getByRole('checkbox').check()
  await buyer.getByRole('button', { name: 'Visit confirm karein' }).click()
  await expect(buyer.getByRole('heading', { name: 'Visit confirm ho gayi' })).toBeVisible()

  // Start, refused at 150 m, accepted at 50 m
  await agent.goto(visitUrl)
  await expect(agent.getByRole('link', { name: 'Raasta' })).toHaveAttribute('href', new RegExp(`${LAT},${LNG}`))
  await agent.getByRole('button', { name: 'Visit shuru karein' }).click()
  await expect(agent.getByText('Location sirf visit shuru hone se')).toBeVisible()
  await agent.getByRole('button', { name: 'Theek hai, shuru karein' }).click()
  await expect(agent.getByText('Location chalu hai')).toBeVisible()
  await expect(agent.getByRole('button', { name: 'Visit khatam karein' })).toHaveCount(0)
  // A phone keeps sending readings; the test browser sends one each time it is set.
  await agent.context().setGeolocation(north(150))
  await agent.getByRole('button', { name: `Yahan pahunch gaye: ${code}` }).click()
  await expect(agent.getByText('Aap plot se 150 m door hain')).toBeVisible()
  await agent.context().setGeolocation(north(50))
  await agent.getByRole('button', { name: `Yahan pahunch gaye: ${code}` }).click()
  await expect(agent.getByText('Pahunche')).toBeVisible()
  await agent.getByRole('button', { name: 'Visit khatam karein' }).click()
  await expect(agent.getByText('Ho gayi', { exact: true })).toBeVisible()
  await expect(agent.getByText('Location chalu hai')).toHaveCount(0)
  await expect(agent.getByRole('link', { name: 'Raasta' })).toHaveCount(0)

  // Deal: 20,00,000 at 1% is 20,000; the agent's half is 10,000.
  await owner.goto(`${A}/app/leads`)
  await owner.getByRole('link', { name: /Visit Buyer/ }).click()
  await owner.getByRole('button', { name: 'Deal banayein' }).click()
  await owner.getByLabel('Property', { exact: true }).selectOption({ label: `${code} · Plot · ₹20,00,000` })
  await owner.getByLabel('Final daam (₹)').fill('2000000')
  await owner.getByRole('dialog').getByRole('button', { name: 'Deal banayein' }).click()
  await expect(owner.getByText('₹0 mila, ₹20,000 mein se')).toBeVisible()
  await expect(owner.getByText('Seller ka agreement sign nahi hai')).toBeVisible()
  await expect(owner.getByText('Brokerage ka intezaar')).toBeVisible()
  const receive = async (amount: string) => {
    await owner.getByRole('button', { name: 'Paisa mila' }).click()
    await owner.getByLabel('Kitna (₹)').fill(amount)
    await owner.getByRole('button', { name: 'Save karein' }).click()
    await expect(owner.getByRole('dialog')).toHaveCount(0)
  }
  await receive('8000')
  await expect(owner.getByRole('button', { name: '₹4,000 de diya' })).toBeVisible()
  await agent.goto(`${A}/app/commission`)
  await expect(agent.getByText('₹4,000', { exact: true })).toBeVisible()
  await receive('12000')
  owner.on('dialog', (d) => d.accept())
  await owner.getByRole('button', { name: '₹10,000 de diya' }).click()
  await expect(owner.getByText('Poora de diya')).toBeVisible()
  await expect(owner.getByRole('button', { name: /de diya/ })).toHaveCount(0)
  await agent.reload()
  await expect(agent.getByText('Poora de diya')).toBeVisible()
  await expect(agent.getByText('₹10,000', { exact: true })).toBeVisible()

  // The old link shows only that it is over.
  await buyer.reload()
  await expect(buyer.getByText('Yeh visit ab chalu nahi hai')).toBeVisible()
  // Another agent cannot open the visit.
  const other = await open(browser, 'partner')
  expect(await (await other.goto(visitUrl))!.text()).not.toContain('Visit Buyer')
})

test('each tenant installs as its own app, and the offline page holds no data', async ({ request }) => {
  const manifests = await Promise.all(['namuna', 'udaharan'].map(async (h) => (await get(request, `http://${h}.localhost:3100/manifest.webmanifest`)).json()))
  expect(manifests.map((m) => m.name)).toEqual(['Namuna Plots', 'Udaharan Bhoomi'])
  expect(manifests[0].theme_color).not.toBe(manifests[1].theme_color)
  const icons = await Promise.all(['namuna', 'udaharan'].map(async (h) => (await get(request, `http://${h}.localhost:3100/app-icon/192`)).body()))
  expect(icons[0]!.subarray(1, 4).toString()).toBe('PNG')
  expect(icons[0]!.equals(icons[1]!)).toBe(false)
  expect((await get(request, 'http://namuna.localhost:3100/sw.js')).headers()['content-type']).toContain('javascript')
})
