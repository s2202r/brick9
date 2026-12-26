import { expect, test } from '@playwright/test'
import { A, open, publishPlot } from './helpers'

test('a broker adds a reel, a short and a video, and a buyer plays them', async ({ browser }) => {
  const owner = await open(browser, 'ownerA')
  const code = (await publishPlot(owner, '165', '17500', '30.31, 77.91')).toLowerCase()
  const add = async (link: string) => {
    await owner.getByRole('button', { name: 'Video jodein' }).click()
    await owner.getByLabel('Video ka link').fill(link)
    await owner.getByRole('dialog').getByRole('button', { name: 'Save karein' }).click()
  }
  await add('https://www.instagram.com/some.broker/')
  await expect(owner.getByText('Yeh link samajh nahi aaya', { exact: false })).toBeVisible()
  await expect(owner.getByLabel('Video ka link')).toHaveValue('https://www.instagram.com/some.broker/')
  await owner.getByRole('button', { name: 'Band karein' }).click()
  for (const [i, link] of ['https://www.instagram.com/reel/Sample_reel1/?igsh=x', 'https://youtube.com/shorts/SampleShrt1', 'https://youtu.be/SampleVide1'].entries()) {
    await add(link)
    await expect(owner.getByRole('dialog')).toHaveCount(0)
    await expect(owner.getByText(`6 mein se ${i + 1} jode gaye`)).toBeVisible()
  }

  // The real players are outside these tests. What matters is which address is asked for, and when.
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage()
  const asked: string[] = []
  await page.route(/youtube|instagram/, (route) => { asked.push(route.request().url()); return route.fulfill({ contentType: 'text/html', body: 'player' }) })
  await page.goto(`${A}/dehradun/x/${code}`)
  await expect(page.getByRole('heading', { name: 'Videos' })).toBeVisible()
  await page.getByRole('button', { name: 'Video 1 chalayein: Instagram Reel' }).scrollIntoViewIfNeeded()
  expect(asked).toEqual([])
  for (const [n, name, player, app] of [
    [1, 'Instagram Reel', 'https://www.instagram.com/reel/Sample_reel1/embed/', 'https://www.instagram.com/reel/Sample_reel1/'],
    [2, 'YouTube Short', 'https://www.youtube-nocookie.com/embed/SampleShrt1?', 'https://www.youtube.com/shorts/SampleShrt1'],
    [3, 'YouTube video', 'https://www.youtube-nocookie.com/embed/SampleVide1?', 'https://www.youtube.com/watch?v=SampleVide1'],
  ] as const) {
    await page.getByRole('button', { name: `Video ${n} chalayein: ${name}` }).click()
    await expect.poll(() => asked.at(-1)).toContain(player)
    await expect(page.getByRole('dialog').getByRole('link')).toHaveAttribute('href', app)
    await page.getByRole('button', { name: 'Band karein' }).click()
    await expect(page.locator('iframe')).toHaveCount(0)
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)

  owner.once('dialog', (d) => d.accept())
  await owner.getByRole('button', { name: 'Hatayein: 1. Instagram Reel' }).click()
  await expect(owner.getByText('6 mein se 2 jode gaye')).toBeVisible()
  await page.reload()
  await expect(page.getByRole('button', { name: /chalayein: / })).toHaveCount(2)
})
