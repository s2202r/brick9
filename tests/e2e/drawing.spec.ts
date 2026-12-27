import { expect, test } from '@playwright/test'
import sharp from 'sharp'
import { B, open } from './helpers'

test('the drawing says how wide the road is, and a photo does not take it off the phone', async ({ browser, page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`${B}/plots`)
  await page.getByRole('main').getByRole('listitem').getByRole('heading', { level: 3 }).getByRole('link').first().click()
  await expect(page).toHaveURL(/-p-\d+$/)
  const url = page.url()
  const drawing = page.getByRole('img', { name: /Plot ka naksha: .* ft ki road/ })
  await expect(drawing).toBeVisible()
  await expect(drawing.getByText(/^\d+ ft road$/)).toBeVisible()
  await expect(page.getByRole('list', { name: 'Photos' })).toHaveCount(0)

  const owner = await open(browser, 'partner')
  await owner.goto(`${B}/app/plots`)
  await owner.getByRole('main').getByRole('link', { name: new RegExp(url.split('-').slice(-2).join('-'), 'i') }).first().click()
  await owner.getByRole('button', { name: 'Badlein: Photos' }).click()
  await owner.getByLabel('Photos chunein').setInputFiles({ name: 'a.jpg', mimeType: 'image/jpeg', buffer: await sharp({ create: { width: 1200, height: 900, channels: 3, background: '#7a8f5a' } }).jpeg().toBuffer() })
  await expect(owner.getByText('1 file taiyaar')).toBeVisible()
  await owner.getByRole('button', { name: 'Photos jodein' }).click()
  await expect(owner.getByRole('dialog')).toHaveCount(0)

  await page.reload()
  await expect(page.getByRole('link', { name: 'Photo 1', exact: false })).toBeVisible()
  await expect(drawing).toBeVisible()
  // The price comes first, then the drawing.
  expect((await drawing.boundingBox())!.y).toBeGreaterThan((await page.getByRole('heading', { level: 1 }).boundingBox())!.y)
  await page.screenshot({ path: 'test-results/drawing.png', fullPage: true })
})
