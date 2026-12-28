import { describe, expect, it } from 'vitest'
import { linePaise, quoteTotal } from '@/lib/domain/quotes'
import { pageIsOpen } from '@/lib/domain/pages'
import { newsLink } from '@/lib/domain/messages'
import { papersFor } from '@/lib/domain/types'

describe('a quotation', () => {
  it('is worked out like the database does it, half a paisa up', () => {
    expect(linePaise(120.55, 145033)).toBe(17483728)
    expect(linePaise(0.01, 50)).toBe(1)
    expect(linePaise(1.1, 3)).toBe(3)
    expect(quoteTotal([{ qty: 120.55, ratePaise: 145033 }, { qty: 2, ratePaise: 50000 }], 1800)).toEqual({ subtotal: 17583728, gst: 3165071, total: 20748799 })
    expect(quoteTotal([], 1800)).toEqual({ subtotal: 0, gst: 0, total: 0 })
  })
  it('leads the office to the right screen', () => {
    expect(['quote_yes', 'quote_no', 'review_new'].map((k) => newsLink(k, null, null))).toEqual(['/app/quotes', '/app/quotes', '/app/reviews'])
  })
})

describe('reviews', () => {
  const site = { sells: 'dealer', trades: [], works: [], pages: [] as string[], about: '', testimonials: [] as unknown[], jobs: [], services: [] }
  it('cannot be switched off by the owner', () => {
    expect(pageIsOpen('testimonials', { ...site, reviews: [1] }, false)).toBe(true)
    expect(pageIsOpen('testimonials', { ...site, reviews: [] }, false)).toBe(false)
    expect(pageIsOpen('testimonials', { ...site, testimonials: [1] }, false)).toBe(false)
  })
})

it('a property to rent needs the ownership paper only', () => {
  expect(papersFor('apartment', true)).toEqual(['title'])
  expect(papersFor('apartment').length).toBeGreaterThan(1)
})
