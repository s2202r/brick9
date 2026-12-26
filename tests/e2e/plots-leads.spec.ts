import { expect, test, type Browser, type Page } from '@playwright/test'
import sharp from 'sharp'
import { A, B, state } from './helpers'

const open = async (browser: Browser, who: string) => (await browser.newContext({ storageState: state(who) })).newPage()
const pdf = { name: 'paper.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n%sample\n') }

/** The screen says "not found", and nothing about the record was sent, not even hidden. (The status is 200: the loading screen has already been sent.) */
async function expectHidden(page: Page, url: string, secrets: string[]) {
  const body = await (await page.goto(url))!.text()
  await expect(page.getByRole('heading', { name: 'Yeh nahi mila' })).toBeVisible()
  for (const secret of secrets) expect(body).not.toContain(secret)
}

async function addLead(page: Page, phone: string, name: string) {
  await page.goto(`${A}/app/leads/new`)
  await page.getByLabel('Buyer ka mobile number').fill(phone)
  await page.getByLabel('Buyer ka naam').fill(name)
  await page.getByLabel('Kya dekhna hai').selectOption({ label: 'Kalyanpur, Dehradun' })
}
const save = (page: Page) => page.getByRole('button', { name: 'Lead save karein' }).click()

test('a plot goes live only after both papers, and its papers stay private', async ({ browser }) => {
  const owner = await open(browser, 'ownerA')
  await owner.goto(`${A}/app/plots/new`)
  // A fixed area: other tests switch places off while this runs.
  await owner.getByLabel('Area').selectOption({ label: 'Kalyanpur' })
  await owner.getByLabel('Size').fill('150')
  await owner.getByLabel('Rate per gaj').fill('18000')
  await owner.getByRole('button', { name: 'Draft save karein' }).click()
  await expect(owner).toHaveURL(/\/app\/plots\/[0-9a-f-]{36}$/)
  const url = owner.url()
  await expect(owner.getByText('Publish se pehle chahiye')).toBeVisible()
  await expect(owner.getByRole('button', { name: 'Publish karein' })).toHaveCount(0)

  await owner.getByRole('button', { name: 'Badlein: Zameen aur RERA' }).click()
  await owner.getByLabel('Land use').selectOption('residential')
  await owner.getByLabel('Nagar seema').selectOption('outside')
  await owner.getByLabel('RERA number nahi hai to kyun').fill('Sample reason')
  await owner.getByRole('button', { name: 'Save karein' }).click()
  await expect(owner.getByRole('dialog')).toHaveCount(0)

  for (const paper of ['Layout approval', 'Title papers']) {
    await owner.getByRole('button', { name: `Badlein: ${paper}` }).click()
    await owner.getByLabel('Document', { exact: true }).setInputFiles(pdf)
    await expect(owner.getByText('1 file taiyaar')).toBeVisible()
    await owner.getByRole('button', { name: 'Papers check kiye' }).click()
    await expect(owner.getByRole('dialog')).toHaveCount(0)
  }

  await owner.getByRole('button', { name: 'Badlein: Photos' }).click()
  await owner.getByLabel('Photos chunein').setInputFiles({ name: 'a.jpg', mimeType: 'image/jpeg', buffer: await sharp({ create: { width: 2400, height: 1800, channels: 3, background: '#7a8f5a' } }).jpeg().toBuffer() })
  await expect(owner.getByText('1 file taiyaar')).toBeVisible()
  await owner.getByRole('button', { name: 'Photos jodein' }).click()
  await expect(owner.getByRole('dialog')).toHaveCount(0)
  await expect.poll(() => owner.getByRole('img', { name: /ki photo 1/ }).evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(100)

  await owner.getByRole('button', { name: 'Badlein: Exact jagah' }).click()
  await owner.getByLabel('Latitude, longitude').fill('12.345678, 77.654321')
  await owner.getByRole('button', { name: 'Save karein' }).click()
  await expect(owner.getByRole('dialog')).toHaveCount(0)
  await owner.getByRole('button', { name: 'Badlein: Seller' }).click()
  await owner.getByLabel('Naam').fill('Gupt Seller')
  await owner.getByRole('button', { name: 'Save karein' }).click()
  await expect(owner.getByRole('dialog')).toHaveCount(0)

  // Still a draft: an agent cannot open it.
  const agent = await open(browser, 'agentA')
  await expectHidden(agent, url, ['Gupt Seller', '18000', '27,00,000'])

  await owner.getByRole('button', { name: 'Publish karein' }).click()
  await expect(owner.getByText('Live', { exact: true })).toBeVisible()

  // Now the agent sees the plot, but none of the private facts are in what the server sent.
  const seen = await agent.goto(url)
  await expect(agent.getByRole('link', { name: 'Is plot ka lead jodein' })).toBeVisible()
  const body = await seen!.text()
  for (const secret of ['12.3456', '77.6543', 'Gupt Seller', 'Sample reason']) expect(body).not.toContain(secret)
  expect(await agent.evaluate(async (path) => (await fetch(path, { redirect: 'manual' })).status, `${new URL(url).pathname}/papers/title`)).toBe(404)
  expect(await owner.evaluate(async (path) => (await fetch(path, { redirect: 'manual' })).type, `${new URL(url).pathname}/papers/title`)).toBe('opaqueredirect')

  // Another tenant's owner gets nothing at the same address.
  const other = await open(browser, 'partner')
  await expectHidden(other, url.replace(A, B), ['Gupt Seller', '27,00,000'])
})

test('two agents register the same buyer at the same moment: one owner, one logged duplicate', async ({ browser }) => {
  const [one, two] = [await open(browser, 'agentA'), await open(browser, 'partner')]
  const owner = await open(browser, 'ownerA')
  for (const n of [1, 2, 3]) {
    const name = `Race Buyer ${n}`
    await Promise.all([addLead(one, `981000010${n}`, name), addLead(two, `+91 98100 0010${n}`, name)])
    await Promise.all([save(one), save(two)])
    const refused = (page: Page) => page.getByRole('alert').filter({ hasText: 'pehle se registered hai' })
    const won = (page: Page) => page.waitForURL(/\/app\/leads\/[0-9a-f-]{36}$/).then(() => 'won')
    const lost = (page: Page) => refused(page).waitFor().then(() => 'lost')
    const results = await Promise.all([one, two].map((p) => Promise.race([won(p), lost(p)])))
    expect(results.sort()).toEqual(['lost', 'won'])
    // The loser is not told whose lead it is.
    const loser = (await refused(one).count()) ? one : two
    await expect(loser.getByRole('main')).not.toContainText(/Sample (Agent|Partner)/)

    await owner.goto(`${A}/app/leads`)
    await owner.getByRole('link', { name: new RegExp(name) }).click()
    await expect(owner.getByText('Kisi aur ne bhi register karna chaaha')).toHaveCount(1)
  }
  await owner.goto(`${A}/app`)
  await expect(owner.getByText(/ne Race Buyer 1 ko dobara register karna chaaha/)).toBeVisible()
})

test('a company lead reaches an agent with its number hidden until they call', async ({ browser }) => {
  const manager = await open(browser, 'managerA')
  await addLead(manager, '9810000201', 'Office Buyer')
  await save(manager)
  await expect(manager.getByRole('heading', { name: 'Office Buyer' })).toBeVisible()
  const url = manager.url()
  await manager.getByRole('button', { name: 'Agent chunein' }).click()
  await manager.getByLabel('Kaun dekh raha hai').selectOption({ label: 'Sample Agent (Agent)' })
  await manager.getByRole('button', { name: 'Save karein' }).click()
  await expect(manager.getByRole('dialog')).toHaveCount(0)

  const agent = await open(browser, 'agentA')
  await agent.goto(`${A}/app`)
  await expect(agent.getByText('Naya lead mila: Office Buyer')).toBeVisible()
  const page = await agent.goto(url)
  await expect(agent.getByText('•••••••201')).toBeVisible()
  expect(await page!.text()).not.toContain('9810000201')

  await agent.getByRole('button', { name: 'Phone karein' }).click()
  await expect(agent.getByText('Phone kiya')).toBeVisible()
  await agent.getByRole('button', { name: 'Update karein' }).click()
  await agent.getByLabel('Agla phone').fill('2026-01-05T10:30')
  await agent.getByRole('button', { name: 'Save karein' }).click()
  await expect(agent.getByRole('dialog')).toHaveCount(0)
  await expect(agent.getByText(/5 Jan, 10:30/).first()).toBeVisible()
  await agent.goto(`${A}/app/leads?show=call`)
  await expect(agent.getByRole('link', { name: /Office Buyer/ })).toBeVisible()

  // Another agent with the address gets nothing.
  const other = await open(browser, 'partner')
  await expectHidden(other, url, ['Office Buyer', '9810000201'])
})

test('only an owner can move a lead away from the agent who brought it, with a reason', async ({ browser }) => {
  const agent = await open(browser, 'agentA')
  await addLead(agent, '9810000301', 'Agent Ka Buyer')
  await save(agent)
  await agent.waitForURL(/\/app\/leads\/[0-9a-f-]{36}$/)
  const url = agent.url()
  await expect(agent.getByText('+919810000301')).toBeVisible()

  const manager = await open(browser, 'managerA')
  await manager.goto(url)
  await expect(manager.getByText('Sample Agent laaye')).toBeVisible()
  await expect(manager.getByRole('button', { name: 'Agent chunein' })).toHaveCount(0)

  const owner = await open(browser, 'ownerA')
  await owner.goto(url)
  await owner.getByRole('button', { name: 'Agent chunein' }).click()
  await owner.getByLabel('Kaun dekh raha hai').selectOption({ label: 'Sample Partner (Agent)' })
  await owner.getByLabel('Wajah').fill('Agent chhutti par hai')
  await owner.getByRole('button', { name: 'Save karein' }).click()
  await expect(owner.getByText(/Lead diya: Sample Partner · Agent chhutti par hai/)).toBeVisible()
  await expectHidden(agent, url, ['Agent Ka Buyer', '9810000301'])
})
