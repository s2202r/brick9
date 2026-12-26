import { expect, type APIRequestContext, type Page } from '@playwright/test'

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
