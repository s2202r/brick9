import { describe, expect, it } from 'vitest'
import { changeSlides, pictureName } from '@/lib/domain/slides'

describe('home page photos', () => {
  const paths = ['t/a.webp', 't/b.webp', 't/c.webp']
  it('moves one to the front', () => expect(changeSlides(paths, 'c.webp', 'first')).toEqual(['t/c.webp', 't/a.webp', 't/b.webp']))
  it('takes one out', () => expect(changeSlides(paths, 'b.webp', 'remove')).toEqual(['t/a.webp', 't/c.webp']))
  it('refuses a photo that is gone, a whole path, and an unknown change', () => {
    for (const [name, change] of [['x.webp', 'remove'], ['t/a.webp', 'remove'], ['a.webp', 'swap']] as const) expect(changeSlides(paths, name, change)).toBeNull()
  })
  it('shows only the file name', () => expect(pictureName('50000000/a.webp')).toBe('a.webp'))
})
