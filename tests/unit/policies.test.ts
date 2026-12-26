import { describe, expect, it } from 'vitest'
import { POLICIES, policyText, type Whose } from '@/lib/domain/policies'

const values = { us: 'Us', platform: 'P', contact: 'C', days: 30 }
describe('policies', () => {
  for (const whose of Object.keys(POLICIES) as Whose[]) for (const name of POLICIES[whose]) {
    it(`${whose} ${name}: the same parts in every language, and no gap left open`, () => {
      const [en, ...others] = ['en', 'hi-Latn', 'hi'].map((lang) => policyText(whose, name, lang, values))
      for (const other of others) expect(other.sections.map((s) => s.length)).toEqual(en!.sections.map((s) => s.length))
      expect(JSON.stringify([en, others])).not.toMatch(/[{]\w+[}]/)
      expect(en!.sections.every((s) => s.length > 1)).toBe(true)
    })
  }
  it('tells a reader without a full text that it is English', () => expect(policyText('site', 'terms', 'gu', values).lang).toBe('en'))
})
