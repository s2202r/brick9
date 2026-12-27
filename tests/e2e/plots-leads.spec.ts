import { createClient } from '@supabase/supabase-js'
import { expect, test, type Page } from '@playwright/test'
import sharp from 'sharp'
import { A, addLead, B, fillPapers, open } from './helpers'

process.loadEnvFile('.env.local')
const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } })
const TENANT_A = '50000000-0000-4000-8000-00000000000a'

/** The screen says "not found", and nothing about the record was sent, not even hidden. (The status is 200: the loading screen has already been sent.) */
async function expectHidden(page: Page, url: string, secrets: string[]) {
  const body = await (await page.goto(url))!.text()
  await expect(page.getByRole('heading', { name: 'Yeh nahi mila' })).toBeVisible()
  for (const secret of secrets) expect(body).not.toContain(secret)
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

  await fillPapers(owner)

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
  await expect(agent.getByRole('link', { name: 'Is property ki lead jodein' })).toBeVisible()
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

test('the board moves a lead by button and by mouse, and suggests who covers the city', async ({ browser }) => {
  const { data: lead } = await db.from('leads').insert({ tenant_id: TENANT_A, name: 'Board Buyer', source: 'phone', phone_last3: '777', interest_location_id: '10000000-0000-4000-8000-000000000011' }).select('id').single()
  const owner = await open(browser, 'ownerA')
  await owner.setViewportSize({ width: 1600, height: 900 })
  await owner.goto(`${A}/app/leads`)
  await owner.getByRole('link', { name: 'Board', exact: true }).click()
  const column = (name: string) => owner.getByRole('region', { name, exact: true })
  await column('Naya').getByRole('button', { name: 'Stage badlein: Board Buyer' }).click()
  await owner.getByRole('dialog').getByRole('button', { name: 'Baat hui' }).click()
  await expect(column('Baat hui').getByText('Board Buyer')).toBeVisible()
  await column('Baat hui').getByRole('listitem').filter({ hasText: 'Board Buyer' }).dragTo(column('Mol-bhaav'), { targetPosition: { x: 80, y: 30 } })
  await expect(column('Mol-bhaav').getByText('Board Buyer')).toBeVisible()
  await expect.poll(async () => (await db.from('leads').select('stage').eq('id', lead!.id).single()).data?.stage).toBe('negotiating')

  // The agent covers Dehradun only, and this buyer wants Indore, so the agent stands under the others.
  const { data: agent } = await db.from('memberships').select('id').eq('tenant_id', TENANT_A).eq('display_name', 'Sample Agent').single()
  const cities = (await db.from('locations').select('id, slug').eq('level', 'city').in('slug', ['dehradun', 'indore'])).data!
  const id = (slug: string) => cities.find((c) => c.slug === slug)!.id
  expect((await db.from('leads').update({ interest_location_id: id('indore') }).eq('id', lead!.id)).error).toBeNull()
  expect((await db.from('membership_locations').insert({ tenant_id: TENANT_A, membership_id: agent!.id, location_id: id('dehradun') })).error).toBeNull()
  await owner.goto(`${A}/app/leads/${lead!.id}`)
  await owner.getByRole('button', { name: 'Agent chunein' }).click()
  await expect(owner.locator('optgroup').first()).toHaveAttribute('label', 'Indore sambhalte hain')
  await expect(owner.locator('optgroup').nth(1).locator('option')).toHaveText(['Sample Agent (Agent)'])
  await db.from('membership_locations').delete().eq('membership_id', agent!.id)
})
