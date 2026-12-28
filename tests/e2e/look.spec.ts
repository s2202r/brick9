import { expect, test } from '@playwright/test'
import { A, PLATFORM } from './helpers'

test.describe('on a wide screen', () => {
  test.use({ viewport: { width: 1360, height: 850 }, isMobile: false, hasTouch: false })

  test('the menu in the header opens, leads on and closes', async ({ page }) => {
    await page.goto(A)
    const button = page.getByRole('banner').getByRole('button', { name: 'Menu', exact: true })
    const panel = page.locator('#site-menu')
    await expect(async () => { await button.click(); await expect(panel).toBeVisible({ timeout: 1000 }) }).toPass()
    await page.keyboard.press('Escape')
    await expect(panel).toBeHidden()
    await expect(button).toBeFocused()
    await button.click()
    await page.mouse.click(700, 800)
    await expect(panel).toBeHidden()
    await button.click()
    await panel.locator('a[href="/contact"]').click()
    await expect(page).toHaveURL(/\/contact$/)
    await expect(panel).toBeHidden()
  })
})

test('models are shown by day or by night, never both', async ({ page, context }) => {
  for (const [mode, shown, hidden] of [['light', '.day-only', '.night-only'], ['dark', '.night-only', '.day-only']] as const) {
    await context.addCookies([{ name: 'mode', value: mode, url: A }])
    await page.goto(`${A}/plots`)
    const card = page.locator('main .stage').first()
    await expect(card.locator(shown)).toBeVisible()
    await expect(card.locator(hidden)).toBeHidden()
  }
})

test('the story can be read whole without movement', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(PLATFORM)
  const steps = page.locator('.story li')
  await expect(steps).toHaveCount(5)
  for (const step of await steps.all()) await expect(step.getByRole('heading')).toBeVisible()
})

test('the picture beside a form follows the kind of property', async ({ page }) => {
  await page.goto(`${A}/post-property`)
  const picture = page.locator('main form').locator('xpath=../..').locator('.stage img:visible').first()
  const before = await picture.getAttribute('src')
  await page.locator('select[name=type]').selectOption('villa')
  await expect(picture).not.toHaveAttribute('src', before!)
})
