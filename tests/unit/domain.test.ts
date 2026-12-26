import { describe, expect, it } from 'vitest'
import { formatArea, toSqm } from '@/lib/domain/area'
import { parseCsv, parseLocationCsv } from '@/lib/domain/csv'
import { cleanHost, parseHostAliases, safeNextPath } from '@/lib/domain/host'
import { formatPriceShort, formatRupees, plotPricePaise, rupeesToPaise } from '@/lib/domain/money'
import { maskPhone, normalisePhone } from '@/lib/domain/phone'
import { applicableRules, type RuleContext, type StateRule } from '@/lib/domain/rules'
import { fillTemplate } from '@/lib/domain/template'
import { contrast, deriveAccent, GROUND, themeCss } from '@/lib/domain/theme'

const india = { prefix: '+91', pattern: '[6-9]\\d{9}' }
const words = { lakh: 'lakh', crore: 'crore' }

describe('phone', () => {
  it.each(['9876543210', '09876543210', '+91 98765 43210', '91-98765-43210', '0091 9876543210', '(+91) 98765.43210', '+919876543210'])('reads %s as one number', (typed) => {
    // "(+91)" starts with a bracket, so it is read as a national number with its country code
    expect(normalisePhone(typed, india)).toBe('+919876543210')
  })
  it.each(['', '12345', '1234567890', '+1 9876543210', '98765432101', '98765x3210', '+91 98765'])('refuses %s', (typed) => {
    expect(normalisePhone(typed, india)).toBeNull()
  })
  it('does not drop 91 from a real number that starts with it', () => expect(normalisePhone('9198765432', india)).toBe('+919198765432'))
  it('masks all but the last three digits', () => expect(maskPhone('+919876543210')).toMatch(/^\+91 •+210$/))
})

describe('money and area', () => {
  it('prices without floating point drift', () => {
    expect(plotPricePaise(100, 1_850_000)).toBe(185_000_000)
    expect(plotPricePaise(120.5, 1_000_001)).toBe(120_500_121)
    expect(plotPricePaise(0.1, 30)).toBe(3)
  })
  it('refuses impossible amounts', () => {
    expect(() => rupeesToPaise(-1)).toThrow(RangeError)
    expect(() => rupeesToPaise(1e300)).toThrow(RangeError)
  })
  it('writes prices the Indian way', () => {
    expect(formatPriceShort(185_000_000, words)).toBe('₹18.5 lakh')
    expect(formatPriceShort(1_250_000_000, words)).toBe('₹1.25 crore')
    expect(formatPriceShort(5_000_000, words)).toBe('₹50,000')
    expect(formatRupees(12_345_678_900)).toBe('₹12,34,56,789')
  })
  it('converts gaj', () => {
    expect(toSqm(100, { sqmFactor: 0.83612736 })).toBe(83.6127)
    expect(formatArea(83.6127, { sqmFactor: 0.83612736, nameEn: 'gaj' })).toBe('100 gaj')
  })
})

describe('titles with empty values', () => {
  const home = '[Plots in {city} | ]{brand}'
  const area = '[Plots in {area}][, {city}] | {brand}'
  it.each([
    [home, { city: 'X', brand: 'B' }, 'Plots in X | B'],
    [home, { city: '', brand: 'B' }, 'B'],
    [area, { area: 'A', city: 'X', brand: 'B' }, 'Plots in A, X | B'],
    [area, { area: 'A', brand: 'B' }, 'Plots in A | B'],
    [area, { brand: 'B' }, 'B'],
    ['Buy land in {city}, {area}', { city: 'X' }, 'Buy land in X'],
    ['{brand}', {}, ''],
  ])('%s', (template, values, expected) => expect(fillTemplate(template, values)).toBe(expected))
  it('does not treat a value as a template', () => expect(fillTemplate('{brand}', { brand: '{city}', city: 'X' })).toBe('{city}'))
})

describe('accent', () => {
  it.each(['#a53a20', '#ffff00', '#ffffff', '#000000', '#808080', '#1f5f8b', '#00ff7f', '#ff69b4', '#777777'])('%s stays readable in both themes', (accent) => {
    for (const mode of ['light', 'dark'] as const) {
      const s = deriveAccent(accent, mode)
      const { ground, surface } = GROUND[mode]
      expect(contrast(s.accent, s.onAccent)).toBeGreaterThanOrEqual(4.5)
      for (const bg of [ground, surface, s.accentSoft]) expect(contrast(s.accentText, bg)).toBeGreaterThanOrEqual(4.5)
      for (const bg of [ground, surface]) expect(contrast(s.accent, bg)).toBeGreaterThanOrEqual(3)
    }
  })
  it('never lets a bad value into the page', () => expect(themeCss('red}</style><script>')).not.toContain('script'))
})

describe('host names', () => {
  it('cleans the header', () => {
    expect(cleanHost('Shop.Example.IN:3000')).toBe('shop.example.in')
    for (const bad of ['', null, 'a/b', '../x', 'a..b', 'x y', '-a.in']) expect(cleanHost(bad)).toBeNull()
  })
  it('follows only local paths after login', () => {
    expect(safeNextPath('/app/invite/abc-_1', '/app')).toBe('/app/invite/abc-_1')
    for (const bad of ['//evil.example', '/\\evil.example', 'https://evil.example', 'javascript:1', '', null]) expect(safeNextPath(bad, '/app')).toBe('/app')
  })
  it('reads aliases', () => expect([...parseHostAliases('a.app=b.localhost, bad ,c.app=')]).toEqual([['a.app', 'b.localhost']]))
})

describe('csv', () => {
  it('reads quotes, commas and a byte order mark', () => expect(parseCsv('\uFEFFa,b\r\n"x, ""y""",2\n\n')).toEqual([['a', 'b'], ['x, "y"', '2']]))
  it('names missing columns', () => expect(parseLocationCsv('state,city\na,b')).toEqual({ error: 'missing_columns', detail: 'district, area' }))
  it('reports an unclosed quote and an empty file', () => {
    expect(parseLocationCsv('state\n"a')).toEqual({ error: 'unclosed_quote' })
    expect(parseLocationCsv('')).toEqual({ error: 'empty' })
  })
})

describe('state rules', () => {
  const rule: StateRule = { id: 'r', locationId: 's1', ruleType: 'buyer_limit', buyerScope: 'outside_state', landUses: ['residential'], municipal: 'outside', maxSqm: 250, wording: 'w', effectiveFrom: null, effectiveTo: null, lastChecked: '2026-01-01', isActive: true }
  const ctx: RuleContext = { locationIds: ['s1', 'd1'], stateId: 's1', buyerStateId: 's2', landUse: 'residential', insideMunicipal: false, sqm: 300, today: '2026-06-01' }
  it('applies and says when the size is over', () => expect(applicableRules([rule], ctx)).toMatchObject({ status: 'rules', rules: [{ exceeds: true }] }))
  it('allows exactly the limit', () => expect(applicableRules([rule], { ...ctx, sqm: 250 })).toMatchObject({ rules: [{ exceeds: false }] }))
  it('never shows another state\'s rule', () => expect(applicableRules([rule], { ...ctx, locationIds: ['s2'], stateId: 's2' })).toEqual({ status: 'ask_us' }))
  it('never shows an unchecked rule', () => expect(applicableRules([{ ...rule, lastChecked: null }], ctx)).toEqual({ status: 'ask_us' }))
  it('ignores expired and future rules', () => {
    expect(applicableRules([{ ...rule, effectiveTo: '2026-05-31' }], ctx)).toEqual({ status: 'ask_us' })
    expect(applicableRules([{ ...rule, effectiveFrom: '2026-06-02' }], ctx)).toEqual({ status: 'ask_us' })
  })
  it('does not apply to a local buyer, but does when the home state is unknown', () => {
    expect(applicableRules([rule], { ...ctx, buyerStateId: 's1' })).toEqual({ status: 'none_apply' })
    expect(applicableRules([rule], { ...ctx, buyerStateId: null }).status).toBe('rules')
  })
})
