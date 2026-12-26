import { expect, it } from 'vitest'
import { tenantHostPattern } from '@/lib/domain/host'

it('gives a new tenant an address that can have a certificate', () => {
  expect(tenantHostPattern('example.in')).toBe('*.example.in')
  expect(tenantHostPattern('brick9.vercel.app')).toBe('brick9-*.vercel.app')
})
