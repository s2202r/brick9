import { describe, expect, it } from 'vitest'
import { directoryHref, readDirectoryQuery, readPlacePath } from '@/lib/domain/directory'

describe('the dealer list', () => {
  const none = readDirectoryQuery({})
  it('reads what the address asks for and ignores nonsense', () => {
    expect(none).toEqual({ show: 'dealers', verified: false, developer: false, type: null, page: 1, q: '' })
    expect(readDirectoryQuery({ show: 'properties', verified: '1', type: 'villa', page: '3', q: ' x ' })).toEqual({ show: 'properties', verified: true, developer: false, type: 'villa', page: 3, q: 'x' })
    expect(readDirectoryQuery({ show: ['a'], type: 'castle', page: '-1', verified: 'yes' })).toEqual(none)
  })
  it('writes the same address back', () => {
    expect(directoryHref([], none)).toBe('/dealers')
    const q = { ...none, show: 'properties' as const, verified: true, developer: true, page: 2 }
    const href = directoryHref([{ slug: 'a-state' }, { slug: 'b' }], q)
    expect(href).toBe('/dealers/a-state/b?show=properties&verified=1&developer=1&page=2')
    expect(readDirectoryQuery(Object.fromEntries(new URL(href, 'http://x').searchParams))).toEqual(q)
  })
  it('takes only what can be a place, four steps deep', () => {
    expect(readPlacePath([])).toEqual([])
    expect(readPlacePath(['a', 'b-1', 'c', 'd'])).toEqual(['a', 'b-1', 'c', 'd'])
    for (const bad of [['A'], ['a,b'], ['a%'], ['a', 'b', 'c', 'd', 'e'], ['-a']]) expect(readPlacePath(bad)).toBeNull()
  })
})
