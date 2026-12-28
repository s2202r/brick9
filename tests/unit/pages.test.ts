import { describe, expect, it } from 'vitest'
import { emi } from '@/lib/domain/emi'
import { pageIsOpen, SITE_PAGES } from '@/lib/domain/pages'

describe('EMI', () => {
  // 10 lakh at 10% for 12 months: 87,915.89 a month by the standard formula.
  it('matches the standard formula to the paisa', () => expect(emi(100_000_000, 10, 12)).toEqual({ monthly: 8_791_589, interest: 5_499_068, total: 105_499_068 }))
  it('spreads a loan without interest evenly', () => expect(emi(1200, 0, 12)).toEqual({ monthly: 100, interest: 0, total: 1200 }))
  it('refuses numbers that make no loan', () => { for (const [p, r, n] of [[0, 8, 12], [100, -1, 12], [100, 8, 0], [100, 8, 1.5], [NaN, 8, 12], [100, NaN, 12]] as const) expect(emi(p, r, n)).toBeNull() })
})

describe('menu pages', () => {
  const full = { sells: 'dealer', trades: [1], works: [1], pages: [...SITE_PAGES], about: 'x', testimonials: [1], jobs: [1], services: [1] }
  it('shows what is on and has something on it', () => expect(SITE_PAGES.filter((p) => pageIsOpen(p, full, true))).toEqual([...SITE_PAGES]))
  it('hides empty pages', () => expect(SITE_PAGES.filter((p) => pageIsOpen(p, { ...full, about: ' ', testimonials: [], jobs: [], services: [], trades: [], works: [] }, false))).toEqual(['find', 'post-property', 'post-requirement', 'area-converter', 'emi-calculator']))
  it('leaves out property pages for a business that sells none', () => expect(SITE_PAGES.filter((p) => pageIsOpen(p, { ...full, sells: null }, true))).toEqual(['about', 'services', 'works', 'careers', 'property-care', 'area-converter', 'testimonials']))
  it('hides what the owner switched off', () => expect(pageIsOpen('emi-calculator', { ...full, pages: [] }, true)).toBe(false))
})
