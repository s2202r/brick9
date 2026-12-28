import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import sharp from 'sharp'
import { A, B, get, open } from './helpers'

const photo = async (color: string) => ({ name: 'a.jpg', mimeType: 'image/jpeg', buffer: await sharp({ create: { width: 1200, height: 900, channels: 3, background: color } }).jpeg().toBuffer() })
const here = { latitude: 30.31, longitude: 78.03, accuracy: 10 }
// These screens have something to show only in the middle of this story, so they are checked here, in both looks.
const fine = async (page: Page) => {
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual([])
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth - screen.width)).toBeLessThanOrEqual(0)
}
const save = (page: Page, name: string) => page.getByRole('dialog').getByRole('button', { name, exact: true }).click()

test('a land owner far away: asks, says yes, gets a report with photos, and pays the dealer', async ({ browser, request }) => {
  test.setTimeout(180_000)
  const owner = await open(browser, 'ownerA')
  // Nothing on offer, no page.
  expect((await get(request, `${A}/property-care`)).status()).toBe(404)
  await owner.goto(`${A}/app/settings/care`)
  await owner.getByRole('button', { name: 'Jodein: Ek baar ki jaanch' }).click()
  await owner.getByRole('dialog').getByLabel('Rate (rupaye)').fill('2500')
  await save(owner, 'Save karein')
  await expect(owner.getByText('₹2,500')).toBeVisible()
  await owner.getByRole('button', { name: 'Jodein: Lagataar dekhbhal' }).click()
  await owner.getByRole('dialog').getByLabel('Har visit ka rate (rupaye)').fill('1000')
  await save(owner, 'Save karein')
  await expect(owner.getByText('₹1,000')).toBeVisible()
  await owner.getByLabel('UPI ID').fill('namuna@upi')
  await owner.getByRole('main').getByRole('button', { name: 'Save karein', exact: true }).click()
  await expect(owner.locator('form', { has: owner.getByLabel('UPI ID') }).getByRole('status')).toHaveText('Save ho gaya')

  // The visitor's side
  const visitor = await (await browser.newContext()).newPage()
  await visitor.goto(`${A}/property-care`)
  await expect(visitor.getByRole('heading', { name: 'Property ki dekhbhal' })).toBeVisible()
  await expect(visitor.getByText('maalikana hak ka saboot')).toBeVisible()
  await fine(visitor)
  await visitor.getByLabel('Property ka type').selectOption('plot')
  await visitor.getByLabel('Aapki property').fill('Plot 7, Sample Colony')
  await visitor.getByLabel('Naam').fill('Dev Sample')
  await visitor.getByLabel('Mobile number').fill('9811100077')
  await visitor.getByLabel('Ye property meri hai').check()
  await visitor.getByLabel('in details se mujhe').check()
  await visitor.waitForTimeout(2500) // Forms sent faster than a person types are refused.
  await visitor.getByRole('button', { name: 'Call ke liye bhejein' }).click()
  await expect(visitor.getByText('Baat ke baad aapko')).toBeVisible()

  // The dealer gives a price and sends the page.
  await owner.goto(`${A}/app/care`)
  await owner.getByRole('link', { name: /Ek baar ki jaanch.*Plot 7/ }).click()
  await owner.getByRole('button', { name: 'Rate batayein' }).click()
  await owner.getByRole('dialog').getByLabel('Rate (rupaye)').fill('2500')
  await owner.getByRole('dialog').getByLabel('Is rate mein').fill('Ek visit, photo aur report')
  await save(owner, 'Rate save karein')
  await expect(owner.getByText('Maalik ki haan ka intezaar')).toBeVisible()
  const job = owner.url()
  await owner.getByRole('link', { name: 'Unka page bhejein' }).click()
  await owner.getByRole('button', { name: 'Unke page ka link banayein' }).click()
  const link = await owner.getByLabel('Link', { exact: true }).inputValue()
  expect(link).toMatch(/^http:\/\/namuna\.localhost:3100\/my-property\/[\w-]{43}$/)
  await owner.getByRole('button', { name: 'Kaagaz jodein' }).click()
  await owner.getByRole('dialog').getByLabel('File', { exact: true }).setInputFiles({ name: 'paper.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n%sample\n') })
  await expect(owner.getByRole('dialog').getByRole('status').first()).toContainText('1')
  await save(owner, 'Save karein')
  await expect(owner.getByText('Mil gaya')).toBeVisible()
  await fine(owner)

  // The land owner says yes. The page is theirs alone.
  const client = await (await browser.newContext()).newPage()
  expect((await get(request, link.replace(A, B))).status()).toBe(200)
  await client.goto(link.replace(A, B))
  await expect(client.getByText('Ye link ab kaam nahi karta')).toBeVisible()
  await client.goto(link)
  await expect(client.getByText('Ek visit, photo aur report')).toBeVisible()
  await expect(client.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/)
  await fine(client)
  await client.getByLabel('Maine rate padh liya').check()
  await client.getByRole('button', { name: 'Haan, shuru karein' }).click()
  await expect(client.getByText('Tay hai')).toBeVisible()

  // The office gives the job to an agent.
  await owner.goto(job)
  await owner.getByRole('button', { name: 'Kaam dein' }).click()
  await owner.getByLabel('Kaun jaayega').selectOption({ label: 'Sample Agent' })
  await save(owner, 'Kaam dein')
  await expect(owner.getByText('Karna hai', { exact: true })).toBeVisible()

  const agent = await open(browser, 'agentA', { geolocation: here, permissions: ['geolocation'] })
  await agent.goto(`${A}/app/care`)
  await agent.getByRole('link', { name: /Plot 7/ }).click()
  await expect(agent.getByText('2,500')).toHaveCount(0)
  await expect(agent.getByText('Dev Sample')).toHaveCount(0)
  await agent.getByRole('button', { name: 'Shuru karein' }).click()
  await agent.getByRole('button', { name: 'Main property par hoon' }).click()
  for (const n of [1, 2, 3, 4]) {
    await agent.getByLabel(`Photo lein: Kona ${n}`).setInputFiles(await photo('#7a8f5a'))
    await expect(agent.getByRole('button', { name: `Hataayein: Kona ${n}` }).or(agent.getByRole('button', { name: new RegExp(`: Kona ${n}$`) }))).toBeVisible()
  }
  const answers = agent.getByRole('radio', { name: 'Theek' })
  await expect(answers).toHaveCount(8)
  for (let i = 0; i < 8; i++) if (i !== 2) await answers.nth(i).check({ force: true })
  await agent.getByRole('group', { name: 'Koi bina ijazat ke use kar raha hai?' }).getByRole('radio', { name: 'Dikkat' }).check({ force: true })
  await agent.getByRole('button', { name: 'Report jama karein' }).click()
  await expect(agent.getByText('par jama nahi hua: har sawaal')).toBeVisible()
  await agent.getByLabel('Kya baat hai?').filter({ visible: true }).fill('Kone par eenten rakhi hain')
  await fine(agent)
  await agent.getByLabel('Do shabdon mein').fill('Zameen khaali hai, ek kone par eenten hain.')
  await agent.getByRole('button', { name: 'Report jama karein' }).click()
  await expect(agent.getByText('Ab office ise dekhegi')).toBeVisible()

  // Nothing reaches the land owner before the office has read it.
  await client.reload()
  await expect(client.getByText('eenten')).toHaveCount(0)
  await owner.goto(job)
  owner.on('dialog', (d) => void d.accept())
  await owner.getByRole('button', { name: 'Maalik ko bhejein' }).click()
  await expect(owner.getByText('Report bheji', { exact: true })).toBeVisible()
  await fine(owner)
  await client.reload()
  await expect(client.getByText('Dikkatein dikhi: 1')).toBeVisible()
  await expect(client.getByText('Kone par eenten rakhi hain')).toBeVisible()
  await fine(client)
  const picture = client.getByRole('img', { name: 'Kona 1' })
  await expect.poll(() => picture.evaluate((x: HTMLImageElement) => x.naturalWidth)).toBeGreaterThan(300)
  expect((await get(request, (await picture.getAttribute('src'))!.replace(/^/, A).replace(/my-property\/[\w-]{43}/, `my-property/${'x'.repeat(43)}`))).status()).toBe(404)
  await expect(client.getByRole('link', { name: 'UPI app se dein' })).toHaveAttribute('href', /^upi:\/\/pay\?pa=namuna%40upi.*am=2500\.00/)

  // Paid, and written down.
  await owner.getByRole('button', { name: 'Paise mile' }).click()
  await save(owner, 'Save karein')
  await expect(owner.getByRole('definition').filter({ hasText: '− ₹2,500' })).toBeVisible()
  await client.reload()
  await expect(client.getByRole('link', { name: 'UPI app se dein' })).toHaveCount(0)

  // Regular care: the yes makes the first visit by itself.
  await owner.goto(job)
  await owner.getByRole('link', { name: 'Maalik aur kaagaz' }).click()
  await owner.getByRole('button', { name: 'Dekhbhal ka rate dein' }).click()
  await save(owner, 'Rate save karein')
  await expect(owner.getByText('Haan ka intezaar')).toBeVisible()
  await client.reload()
  await client.getByLabel('Maine rate padh liya').check()
  await client.getByRole('button', { name: 'Haan, shuru karein' }).click()
  await expect(client.getByText('Chalu', { exact: true })).toBeVisible()
  await owner.goto(`${A}/app/care`)
  await expect(owner.getByRole('link', { name: /Lagataar dekhbhal.*Kisi ko dein/ })).toBeVisible()

  // "I want to sell" lands among the requests.
  client.on('dialog', (d) => void d.accept())
  await client.getByRole('button', { name: 'Ye property bechni hai' }).click()
  await expect(client.getByText('Unhe bata diya hai')).toBeVisible()
  await owner.goto(`${A}/app/enquiries`)
  await expect(owner.getByText('Dev Sample')).toBeVisible()
})
