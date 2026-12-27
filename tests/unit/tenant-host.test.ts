import { expect, it } from 'vitest'
import { isTenantAddress, platformRedirect, tenantHostPattern } from '@/lib/domain/host'

it('gives a new tenant an address that can have a certificate', () => {
  expect(tenantHostPattern('example.in')).toBe('*.example.in')
  expect(tenantHostPattern('brick9.vercel.app')).toBe('brick9-*.vercel.app')
})

it('knows the shape of a dealer\'s free address', () => {
  expect(isTenantAddress('brick9-anna.vercel.app', 'brick9.vercel.app')).toBe(true)
  expect(isTenantAddress('plots.vercel.app', 'brick9.vercel.app')).toBe(false)
  expect(isTenantAddress('anna.example.in', 'example.in')).toBe(true)
  expect(isTenantAddress('example.in', 'example.in')).toBe(false)
})

it('sends visitors to the main address, and leaves the admin a way in', () => {
  const [first, main] = ['first.example', 'www.main.example']
  for (const path of ['/', '/pricing', '/signup', '/policies/refunds']) expect(platformRedirect(first, path, first, main), path).toBe(main)
  for (const path of ['/admin', '/admin/login', '/admin/address', '/media/logo/480', '/mark']) expect(platformRedirect(first, path, first, main), path).toBeNull()
  expect(platformRedirect('main.example', '/admin', first, main)).toBe(main)
  expect(platformRedirect(main, '/', first, main)).toBeNull()
  expect(platformRedirect(first, '/', first, null)).toBeNull()
})
