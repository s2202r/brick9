import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { PRICE_UNITS, proPath, readProPath, roleOf } from '@/lib/domain/trades'

describe('trades', () => {
  it('knows the same price units as the database', () => {
    const list = readFileSync('supabase/migrations/20261230102500_trades.sql', 'utf8').match(/price_unit in \(([^)]*)\)/)![1]!
    expect(list.split(',').map((x) => x.trim().replaceAll("'", ''))).toEqual([...PRICE_UNITS])
  })
  it('writes and reads addresses of the list', () => {
    const path = [{ slug: 'some-state' }, { slug: 'some-district' }]
    expect(proPath(null, [])).toBe('/professionals')
    expect(proPath('painter', [])).toBe('/professionals/painter')
    expect(proPath(null, path)).toBe('/professionals/all/some-state/some-district')
    expect(readProPath(['all', 'some-state'])).toEqual({ trade: null, path: ['some-state'] })
    expect(readProPath(['painter'])).toEqual({ trade: 'painter', path: [] })
    expect(readProPath([])).toEqual({ trade: null, path: [] })
    for (const bad of [['A'], ['a', 'b', 'c', 'd', 'e', 'f'], ['a', '../x']]) expect(readProPath(bad)).toBeNull()
  })
  it('knows who sells property', () => expect(['dealer', 'developer', 'service'].map((k) => roleOf(k as 'dealer'))).toEqual(['dealer', 'developer', null]))
})
