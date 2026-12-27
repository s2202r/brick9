import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { A, fillPapers, get, open } from './helpers'

const clean = async (page: Page) => {
  // The title is sent a moment after the page.
  await expect(page).toHaveTitle(/./)
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth - screen.width)).toBeLessThanOrEqual(0)
}
const id = (page: Page) => page.waitForURL(/\/app\/plots\/[0-9a-f-]{36}$/)

async function place(page: Page) {
  await page.getByRole('button', { name: 'Badlein: Exact jagah' }).click()
  await page.getByLabel('Latitude, longitude').fill('30.361234, 77.921234')
  await page.getByRole('button', { name: 'Save karein' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
}
async function publish(owner: Page, papers: string[]) {
  await fillPapers(owner, papers)
  await owner.getByRole('button', { name: /^(Jodein|Badlein): Seller/ }).click()
  await owner.getByLabel('Naam', { exact: true }).fill('Sample Seller')
  await owner.getByRole('button', { name: 'Save karein' }).click()
  await expect(owner.getByRole('dialog')).toHaveCount(0)
}

test('an agent drafts a coming-soon project and a villa in it, and the owner puts both live', async ({ browser, request }) => {
  test.setTimeout(120_000)
  const [agent, owner] = [await open(browser, 'agentA'), await open(browser, 'ownerA')]
  await agent.goto(`${A}/app/plots/new`)
  await agent.getByText('Project', { exact: true }).click()
  await agent.getByLabel('Project ka naam').fill('Test Greens')
  await agent.getByLabel('Project abhi kahan tak hai').selectOption({ label: 'Jaldi aa raha hai' })
  await agent.getByRole('checkbox', { name: 'Villa' }).check()
  await agent.getByLabel('Area', { exact: true }).selectOption({ label: 'Kalyanpur' })
  await agent.getByLabel('Project ki zameen').fill('5000')
  await clean(agent)
  await agent.getByRole('button', { name: 'Draft save karein' }).click()
  await id(agent)
  const project = agent.url()
  await place(agent)
  // The agent prepares; papers, seller and publishing are not on this screen.
  await expect(agent.getByText('Papers dekh kar owner ya manager', { exact: false })).toBeVisible()
  await expect(agent.getByRole('button', { name: 'Publish karein' })).toHaveCount(0)
  await expect(agent.getByText('Title papers')).toHaveCount(0)
  await clean(agent)

  await agent.getByRole('link', { name: 'Is project mein property jodein' }).click()
  await agent.waitForURL(/new\?project=/)
  await agent.getByText('Villa', { exact: true }).click()
  await expect(agent.getByLabel('Project', { exact: true }).locator('option:checked')).toHaveText('Test Greens')
  await agent.getByLabel('Zameen', { exact: true }).fill('240')
  await agent.getByLabel('Kul daam, rupaye mein').fill('16500000')
  await expect(agent.getByText('₹1,65,00,000')).toBeVisible()
  await agent.getByLabel('Bedroom').fill('4')
  await agent.getByRole('button', { name: 'Draft save karein' }).click()
  await id(agent)
  const villa = agent.url()
  await place(agent)

  for (const url of [project, villa]) {
    await owner.goto(url)
    await expect(owner.getByText('Kisne joda')).toBeVisible()
    await publish(owner, url === villa ? ['Building approval', 'Title papers'] : ['Layout approval', 'Title papers'])
    owner.once('dialog', (d) => void d.accept())
    await owner.getByRole('button', { name: 'Publish karein' }).click()
    await expect(owner.getByText('Live', { exact: true })).toBeVisible()
  }
  await agent.goto(villa)
  await expect(agent.getByRole('link', { name: 'Property badlein' })).toHaveCount(0)

  const visitor = await (await browser.newContext()).newPage()
  await visitor.goto(`${A}/`)
  await clean(visitor)
  await visitor.goto(`${A}/plots?type=projects`)
  await clean(visitor)
  await visitor.getByRole('link', { name: /Test Greens|Daam poochein/ }).first().click()
  await expect(visitor.getByRole('heading', { level: 1 })).toContainText('Test Greens')
  await expect(visitor.getByText('Jaldi aa raha hai').first()).toBeVisible()
  await clean(visitor)
  await visitor.getByRole('link', { name: /₹1.65 crore/ }).click()
  await expect(visitor.getByText('4 BHK Villa', { exact: false }).first()).toBeVisible()
  await expect(visitor.getByRole('link', { name: 'Test Greens project mein' })).toBeVisible()
  await expect(visitor.getByText('Building ka approved naksha', { exact: false })).toBeVisible()
  await clean(visitor)
  expect(await (await get(request, visitor.url())).text()).not.toMatch(/30\.3612|77\.9212|Sample Seller/)
  // The header stays in reach however far the page is scrolled.
  await visitor.evaluate(() => scrollTo(0, 900))
  await expect(visitor.getByRole('banner')).toBeInViewport()
  expect((await visitor.getByRole('banner').boundingBox())!.y).toBeLessThanOrEqual(1)
})

test('each kind asks for its own facts', async ({ browser }) => {
  const owner = await open(browser, 'ownerA')
  await owner.goto(`${A}/app/plots/new`)
  await owner.getByText('Dukaan', { exact: true }).click()
  await expect(owner.getByLabel('Bedroom')).toHaveCount(0)
  await expect(owner.getByLabel('Unit', { exact: true }).locator('option:checked')).toHaveText('sq ft')
  await owner.getByLabel('Carpet area').fill('320')
  await owner.getByLabel('Kul daam, rupaye mein').fill('3850000')
  await owner.getByLabel('Kaunsi manzil').fill('0')
  await owner.getByRole('button', { name: 'Draft save karein' }).click()
  await id(owner)
  await expect(owner.getByText('Dukaan', { exact: false }).first()).toBeVisible()
  await owner.getByRole('link', { name: /badlein/i }).first().click()
  await expect(owner.getByLabel('Kul daam, rupaye mein')).toHaveValue('3850000')
  await expect(owner.getByLabel('Kaunsi manzil')).toHaveValue('0')
})

test('light or dark: the phone decides until the visitor does', async ({ browser }) => {
  const page = await (await browser.newContext({ colorScheme: 'dark', viewport: { width: 1280, height: 800 } })).newPage()
  const ground = () => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor)
  await page.goto(`${A}/`)
  const dark = await ground()
  await page.getByRole('button', { name: 'Light / dark' }).click()
  const light = await ground()
  expect([dark, light]).toEqual(['rgb(6, 10, 12)', 'rgb(237, 242, 244)'])
  await page.goto(`${A}/plots`)
  expect(await ground()).toBe(light)
})

test('the city turns under the finger, and a tap opens the property', async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage()
  await page.goto(`${A}/`)
  const city = page.getByRole('group', { name: 'Properties ka 3D sheher' })
  const spin = () => page.locator('.city-ground').evaluate((e) => getComputedStyle(e).getPropertyValue('--spin'))
  const box = (await city.boundingBox())!
  const [before, y] = [await spin(), box.y + box.height * 0.8]
  await page.mouse.move(box.x + 300, y)
  await page.mouse.down()
  await page.mouse.move(box.x + 420, y, { steps: 5 })
  await page.mouse.up()
  expect(await spin()).not.toBe(before)
  await page.reload()
  await city.getByRole('link').first().click()
  await expect(page).toHaveURL(/-p-\d+$/)
})
