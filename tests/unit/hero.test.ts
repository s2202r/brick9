import { describe, expect, it } from 'vitest'
import { heroListings } from '@/lib/domain/hero'

const live = [{ id: 'a', type: 'plot' }, { id: 'b', type: 'plot' }, { id: 'c', type: 'villa' }] as const
const ids = (...args: Parameters<typeof heroListings>) => heroListings(...args).map((p) => p.id)

describe('listings in the 3D view', () => {
  it('shows one of each kind first when the owner picked none', () => expect(ids('town', [], [...live])).toEqual(['a', 'c', 'b']))
  it('keeps the order the owner picked and skips what is gone', () => expect(ids('town', ['c', 'x', 'a'], [...live])).toEqual(['c', 'a']))
  it('goes back to the newest when every pick is gone', () => expect(ids('one', ['x'], [...live])).toEqual(['a']))
  it('shows no listing in a plain town or when switched off', () => { expect(ids('plain', ['a'], [...live])).toEqual([]); expect(ids('off', ['a'], [...live])).toEqual([]) })
  it('never shows more than six', () => expect(ids('town', [], Array.from({ length: 9 }, (_, i) => ({ id: String(i), type: 'shop' as const })))).toHaveLength(6))
})
