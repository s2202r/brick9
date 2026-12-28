import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { A, B, PLATFORM, state } from './helpers'

const screens = [
  ...['/', '/plots', '/plots?view=map', '/dehradun/bhauwala', '/dehradun/bhauwala/100-gaj-p-102', '/book', '/book?plots=p-102,p-103', '/my-visit/not-a-real-token-000000', '/contact', '/privacy', '/policies/code-of-conduct', '/privacy/request', '/terms', '/report?plot=p-102', '/plots?type=plots', '/nothing-here', '/post-property', '/post-requirement', '/area-converter', '/emi-calculator'].map((path) => [undefined, A + path] as const),
  [undefined, `${A}/app/login`],
  ['ownerA', `${A}/app/settings/public-page`], ['ownerA', `${A}/app/settings/brand`], ['ownerA', `${A}/app/settings/domain`], ['ownerA', `${A}/app/settings/pages`], ['ownerA', `${A}/app/enquiries`], ['ownerA', `${A}/app/care`], ['ownerA', `${A}/app/care/caretakers`], ['ownerA', `${A}/app/services`], ['ownerA', `${A}/app/settings/business`], ['ownerA', `${A}/app/settings/care`], [undefined, `${A}/my-property/${'x'.repeat(43)}`],
  ['ownerA', `${A}/app`], ['ownerA', `${A}/app/plots`], ['ownerA', `${A}/app/plots/new`], ['ownerA', `${A}/app/leads`], ['ownerA', `${A}/app/leads/new`], ['ownerA', `${A}/app/profile`], ['ownerA', `${A}/app/visits`], ['ownerA', `${A}/app/deals`], ['ownerA', `${A}/app/commission`], ['ownerA', `${A}/app/agents`], ['ownerA', `${A}/app/settings/slots`], ['ownerA', `${A}/app/settings/rates`], ['agentA', `${A}/app/install`], ['agentA', `${A}/app/plots/new`], ['ownerA', `${A}/app/team`], ['ownerA', `${A}/app/settings/locations`],
  ['ownerA', `${A}/app/reports`], ['ownerA', `${A}/app/notifications`], ['ownerA', `${A}/app/settings/messages`], ['ownerA', `${A}/app/privacy-requests`], ['admin', `${PLATFORM}/admin/messages`],
  ['admin', `${PLATFORM}/admin/locations`], ['admin', `${PLATFORM}/admin/locations/import`], ['admin', `${PLATFORM}/admin/land-units`], ['admin', `${PLATFORM}/admin/trades`], ['admin', `${PLATFORM}/admin/state-rules`],
  ...['/', '/pricing', '/dealers', '/dealers/uttarakhand?show=properties', '/dealers?q=deh', '/professionals', '/professionals/painter?q=deh', '/terms', '/privacy', '/policies/refunds', '/signup', '/admin/login'].map((path) => [undefined, PLATFORM + path] as const), ['admin', `${PLATFORM}/onboarding`], ['admin', `${PLATFORM}/pricing`], ['ownerA', `${A}/plots`],
  ...['credits', 'invoices', 'support-access'].map((path) => ['ownerA', `${A}/app/settings/${path}`] as const), ['partner', `${B}/app/settings/credits`], ['ownerA', `${A}/app/export`],
  ...['', '/tenants', '/tenants/50000000-0000-4000-8000-00000000000a', '/domains', '/credits', '/payments', '/abuse', '/integrations', '/look'].map((path) => ['admin', `${PLATFORM}/admin${path}`] as const),
] as const

for (const scheme of ['light', 'dark'] as const) {
  for (const [who, url] of screens) {
    test(`${scheme}: ${who ?? 'visitor'} ${new URL(url).host}${new URL(url).pathname}${new URL(url).search}`, async ({ browser }) => {
      const page = await (await browser.newContext({ storageState: who && state(who), colorScheme: scheme, viewport: { width: 390, height: 844 } })).newPage()
      await page.goto(url)
      // The real screen, not its loading state.
      await expect(page.locator('h1')).toBeVisible()
      await expect(page.getByRole('status', { name: 'Khul raha hai' })).toHaveCount(0)
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual([])
      expect(await page.evaluate(() => document.documentElement.scrollWidth - screen.width)).toBeLessThanOrEqual(0)
    })
  }
}

// Longer words must not push the page sideways.
for (const lang of ['en', 'hi', 'pa', 'mr', 'gu']) {
  test(`fits the phone in ${lang}`, async ({ browser }) => {
    const context = await browser.newContext({ storageState: state('ownerA'), viewport: { width: 360, height: 780 } })
    await context.addCookies([{ name: 'lang', value: lang, url: A }])
    const page = await context.newPage()
    for (const path of ['/', '/plots', '/dehradun/bhauwala/100-gaj-p-102', '/book?plots=p-102,p-103,p-104', '/privacy', '/privacy/request', '/report', '/post-property', '/post-requirement', '/area-converter', '/emi-calculator']) {
      await page.goto(A + path)
      await expect(page.locator('h1')).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth - screen.width), path).toBeLessThanOrEqual(0)
    }
    await context.addCookies([{ name: 'lang', value: lang, url: PLATFORM }])
    for (const path of ['/', '/pricing', '/dealers', '/dealers?show=properties', '/professionals', '/terms', '/policies/data-protection', '/signup']) {
      await page.goto(PLATFORM + path)
      await expect(page.locator('h1')).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth - screen.width), path).toBeLessThanOrEqual(0)
    }
    for (const path of ['', '/leads', '/plots', '/plots/new', '/visits', '/profile', '/agents', '/settings/rates', '/settings/public-page', '/settings/domain', '/install', '/reports', '/notifications', '/settings/messages', '/privacy-requests', '/settings/credits', '/settings/support-access', '/settings/pages', '/enquiries', '/export', '/care', '/settings/care']) {
      await page.goto(`${A}/app${path}`)
      await expect(page.locator('h1')).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth - screen.width), path).toBeLessThanOrEqual(0)
    }
  })
}
