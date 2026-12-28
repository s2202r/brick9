import { expect, type APIRequestContext, type Browser, type BrowserContextOptions, type Page } from '@playwright/test'

export const A = 'http://namuna.localhost:3100'
export const B = 'http://udaharan.localhost:3100'
export const PLATFORM = 'http://localhost:3100'
export const state = (name: string) => `test-results/.auth/${name}.json`

export async function login(page: Page, origin: string, phone: string, path = '/app/login') {
  await page.goto(origin + path)
  await page.getByLabel('Mobile number').fill(phone)
  await page.getByRole('button', { name: 'Code bhejein' }).click()
  await page.getByLabel('6 ank ka code').fill('123456')
  await page.getByRole('button', { name: 'Login karein' }).click()
  await expect(page).not.toHaveURL(/login/)
}

/** Plain HTTP to a tenant host. Outside the browser *.localhost may not resolve, so the Host header carries it. */
export function get(request: APIRequestContext, url: string, headers: Record<string, string> = {}) {
  const { host, pathname } = new URL(url)
  return request.get(`http://localhost:3100${pathname}`, { headers: { ...headers, host }, maxRedirects: 0 })
}

export const open = async (browser: Browser, who: string, options: BrowserContextOptions = {}) => (await browser.newContext({ storageState: state(who), ...options })).newPage()

export async function addLead(page: Page, phone: string, name: string) {
  await page.goto(`${A}/app/leads/new`)
  await page.getByLabel('Buyer ka mobile number').fill(phone)
  await page.getByLabel('Buyer ka naam').fill(name)
  await page.getByLabel('Kya dekhna hai').selectOption({ label: 'Kalyanpur, Dehradun' })
}

export async function addCity(owner: Page, state: string, district: string, city: string) {
  await owner.getByRole('main').getByRole('button', { name: 'City jodein' }).first().click()
  await owner.getByLabel('State', { exact: true }).selectOption({ label: state })
  await owner.getByLabel('Zila', { exact: true }).selectOption({ label: district })
  await owner.getByLabel('City', { exact: true }).selectOption({ label: city })
  await owner.getByRole('dialog').getByRole('button', { name: 'Jodein' }).click()
  await expect(owner.getByRole('dialog')).toHaveCount(0)
}

export async function addArea(owner: Page, city: string, area: string) {
  await owner.getByRole('region', { name: city }).getByRole('button', { name: 'Area jodein' }).click()
  await owner.getByRole('checkbox', { name: area, exact: true }).check()
  await owner.getByRole('button', { name: 'Area jodein (1)' }).click()
  await expect(owner.getByRole('dialog')).toHaveCount(0)
  await expect(owner.getByRole('region', { name: city })).toContainText(area)
}

/** On a draft plot's page: everything that publishing asks for. */
export async function fillPapers(owner: Page, papers = ['Layout approval', 'Title papers'], land = true) {
  if (land) {
    await owner.getByRole('button', { name: 'Badlein: Zameen aur RERA' }).click()
    await owner.getByLabel('Land use').selectOption('residential')
    await owner.getByLabel('Nagar seema').selectOption('outside')
    await owner.getByLabel('RERA number nahi hai to kyun').fill('Sample reason')
    await owner.getByRole('button', { name: 'Save karein' }).click()
    await expect(owner.getByRole('dialog')).toHaveCount(0)
  }
  for (const paper of papers) {
    await owner.getByRole('button', { name: `Badlein: ${paper}` }).click()
    await owner.getByLabel('Document', { exact: true }).setInputFiles({ name: 'paper.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n%sample\n') })
    await expect(owner.getByText('1 file taiyaar')).toBeVisible()
    await owner.getByRole('button', { name: 'Papers check kiye' }).click()
    await expect(owner.getByRole('dialog')).toHaveCount(0)
  }
}

export async function publishPlot(owner: Page, size: string, rate: string, point: string, origin = A) {
  await owner.goto(`${origin}/app/plots/new`)
  await owner.getByLabel('Area').selectOption({ label: 'Kalyanpur' })
  await owner.getByLabel('Size').fill(size)
  await owner.getByLabel('Rate per gaj').fill(rate)
  await owner.getByRole('button', { name: 'Draft save karein' }).click()
  await owner.waitForURL(/\/app\/plots\/[0-9a-f-]{36}$/)
  await fillPapers(owner)
  await owner.getByRole('button', { name: 'Badlein: Exact jagah' }).click()
  await owner.getByLabel('Latitude, longitude').fill(point)
  await owner.getByRole('button', { name: 'Save karein' }).click()
  await expect(owner.getByRole('dialog')).toHaveCount(0)
  await owner.getByRole('button', { name: 'Publish karein' }).click()
  await expect(owner.getByText('Live', { exact: true })).toBeVisible()
  return (await owner.getByText(/^P-\d+ ·/).first().innerText()).match(/P-\d+/)![0]
}

/** The test phone has as few processors as this computer. A phone with this gets the 3D town. */
export const fastPhone = (page: Page) => page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'hardwareConcurrency', { get: () => 8 }))
