import { createHash } from 'node:crypto'
import { beforeAll, describe, expect, it } from 'vitest'
import { apexOf, domainStatus, readDomain, recordName, twinOf } from '@/lib/domain/domains'
import { goodProof } from '@/lib/domain/proof'
import { codeFromSlug, countTally, filterCount, filterQuery, layoutMap, mapTiles, plotPath, readFilters, searchPlots, similarPlots, sqft, tally, type PublicPlot } from '@/lib/domain/search'
import { byDay } from '@/lib/domain/slots'
import { checkTicket, makeTicket } from '@/lib/server/human'
import { jsonLd, whatsappLink } from '@/lib/server/website'

const place = (slug: string) => ({ id: slug, slug, name_en: slug, name_hi: '' })
const plot = (n: number, o: Partial<PublicPlot> = {}): PublicPlot => ({
  id: `id${n}`, code: `p-${n}`, size: 100, unit: { name_en: 'gaj', name_hi: 'गज' }, sqm: 83.6127, pricePaise: n * 10_000_000, ratePaise: 1, roadM: 6.1, frontM: null, depthM: null, facing: null,
  lat: null, lng: null, publishedAt: `2026-01-${10 + n}T00:00:00Z`, photo: null, area: place('north'), city: place('one'),
  type: 'plot', bedrooms: null, bathrooms: null, floorNo: null, floors: null, parking: null, furnishing: null, builtSqm: null, name: null, developer: null, stage: null, unitTypes: [], priceToPaise: null, unitCount: null, launchOn: null, possessionOn: null, forRent: false, depositPaise: null, maintenancePaise: null, minMonths: null, project: null, ...o,
})
const none = readFilters({})
const codes = (list: PublicPlot[]) => list.map((p) => p.code)

describe('plot addresses', () => {
  it('reads well and finds the plot by its code alone', () => {
    expect(plotPath(plot(7))).toBe('/one/north/100-gaj-p-7')
    expect(plotPath(plot(7, { size: 1200.5, unit: { name_en: 'sq ft', name_hi: '' } }))).toBe('/one/north/1200-5-sq-ft-p-7')
    expect(['100-gaj-p-7', '90-gaj-p-7', 'p-7', '100-gaj', 'xp-7', 'p-7-x'].map(codeFromSlug)).toEqual(['p-7', 'p-7', 'p-7', null, null, null])
  })
})

describe('search', () => {
  const plots = [plot(1), plot(2, { area: place('south') }), plot(3, { roadM: null }), plot(4, { city: place('two'), sqm: 200 })]
  it('ignores nonsense in the address', () => {
    expect(readFilters({ min: 'abc', max: '-4', sort: 'x', view: 'y', city: '../etc', area: ['ok', "'; drop"], road: '1e99' })).toEqual({ ...none, areas: ['ok'] })
  })
  it('turns filters into an address and back', () => {
    const f = readFilters({ city: 'one', area: ['north', 'south'], min: '5', max: '20', smin: '90', road: '20', sort: 'low', view: 'map' })
    expect(readFilters(Object.fromEntries([...new URLSearchParams(filterQuery(f)).keys()].map((k) => [k, new URLSearchParams(filterQuery(f)).getAll(k)])))).toEqual(f)
    expect(filterCount(f)).toBe(6)
    expect(filterQuery(none)).toBe('')
  })
  it('filters by place, price, size and road', () => {
    expect(codes(searchPlots(plots, { ...none, city: 'one' }, 1))).toEqual(['p-3', 'p-2', 'p-1'])
    expect(codes(searchPlots(plots, { ...none, areas: ['south'] }, 1))).toEqual(['p-2'])
    expect(codes(searchPlots(plots, { ...none, min: 2, max: 3 }, 1))).toEqual(['p-3', 'p-2'])
    // 100 gaj typed as the smallest size still finds a plot of exactly 100 gaj.
    expect(codes(searchPlots(plots, { ...none, sizeMin: 100, sizeMax: 100 }, 0.83612736))).toEqual(['p-3', 'p-2', 'p-1'])
    // A plot whose road is not known is not promised to be on a 20 ft road.
    expect(codes(searchPlots(plots, { ...none, road: 20, sort: 'low' }, 1))).toEqual(['p-1', 'p-2', 'p-4'])
    expect(codes(searchPlots(plots, { ...none, sort: 'big' }, 1))[0]).toBe('p-4')
  })
  it('counts beforehand exactly what the search will find', () => {
    const rows = tally([...plots, plot(5, { forRent: true, pricePaise: 2_500_000 })])
    expect([null, 20, 25].map((max) => countTally(rows, { rent: true, type: null, area: '', max }))).toEqual([1, 0, 1])
    for (const type of [null, 'plots', 'projects'] as const) for (const area of ['', 'south']) for (const max of [null, 5, 20, 200])
      expect(countTally(rows, { rent: false, type, area, max })).toBe(searchPlots(plots, { ...none, type, areas: area ? [area] : [], max }, 1).length)
  })
  it('keeps a month of rent apart from a price', () => {
    const both = [plot(1), plot(5, { forRent: true, pricePaise: 2_500_000 })]
    const find = (q: Record<string, string>) => codes(searchPlots(both, readFilters(q), 1))
    expect(find({})).toHaveLength(2)
    expect(find({ for: 'rent' })).toEqual(['p-5'])
    expect(find({ for: 'rent', max: '25' })).toEqual(['p-5'])
    expect(find({ for: 'rent', max: '20' })).toEqual([])
    // 5 lakh is a price to buy, so it never finds a cheap rent.
    expect(find({ max: '5' })).toEqual(['p-1'])
    expect(readFilters(Object.fromEntries(new URLSearchParams(filterQuery(readFilters({ for: 'rent' })))))).toEqual(readFilters({ for: 'rent' }))
    expect(similarPlots(both, both[0]!)).toEqual([])
  })
  it('suggests plots in the same city, nearest price first', () => {
    expect(codes(similarPlots([...plots, plot(9)], plots[0]!))).toEqual(['p-3', 'p-9', 'p-2'])
  })
  it('knows a gaj is nine square feet', () => expect(sqft(100 * 0.83612736)).toBe(900))
})

describe('map', () => {
  it('puts north at the top, joins neighbours and never zooms in on one plot', () => {
    const { groups, widthM } = layoutMap([plot(1, { lat: 10, lng: 20 }), plot(2, { lat: 10.05, lng: 20 }), plot(3, { lat: 10.0001, lng: 20 }), plot(4)])
    expect(groups.map((g) => g.codes)).toEqual([['p-1', 'p-3'], ['p-2']])
    expect(groups[1]!.y).toBeLessThan(groups[0]!.y)
    expect(widthM).toBeGreaterThan(5000)
    expect(layoutMap([plot(1, { lat: 10, lng: 20 })])).toMatchObject({ widthM: 3000, groups: [{ x: 50, y: 50, codes: ['p-1'] }] })
    expect(layoutMap([plot(4)]).groups).toEqual([])
  })
  it('covers the whole square with street map pictures, the point in its own one', () => {
    for (const [lat, lng, width] of [[30.32, 78.03, 3000], [12.97, 77.59, 45_000], [0, 0, 500_000]] as const) {
      const tiles = mapTiles(lat, lng, width)
      expect(tiles.length).toBeLessThanOrEqual(16)
      expect(tiles[0]!.size).toBeGreaterThan(49)
      expect(tiles[0]!.size).toBeLessThanOrEqual(100.01)
      expect(Math.min(...tiles.map((p) => p.left))).toBeLessThanOrEqual(0)
      expect(Math.min(...tiles.map((p) => p.top))).toBeLessThanOrEqual(0)
      expect(Math.max(...tiles.map((p) => p.left + p.size))).toBeGreaterThanOrEqual(100)
      expect(Math.max(...tiles.map((p) => p.top + p.size))).toBeGreaterThanOrEqual(100)
    }
    // Worked out by hand with the published formula: London, zoom 10 is picture 511/340.
    const middle = mapTiles(51.5074, -0.1278, 40_000).find((p) => p.left <= 50 && p.left + p.size > 50 && p.top <= 50 && p.top + p.size > 50)!
    expect([middle.z, middle.x, middle.y]).toEqual([10, 511, 340])
  })
})

describe('domains', () => {
  it('reads what people paste', () => {
    expect(['https://WWW.Example.in/page?x', ' example.co.in ', 'example', 'exa mple.in', '1.2.3.4', 'localhost', 'a..in'].map(readDomain)).toEqual(['www.example.in', 'example.co.in', null, null, null, null, null])
  })
  it('pairs www with the bare name only', () => {
    expect(['example.in', 'www.example.in', 'a.b.example.com', 'www.example.co.in', 'example.net.in', 'co.com', 'www.co.com'].map(apexOf)).toEqual(['example.in', 'example.in', 'example.com', 'example.co.in', 'example.net.in', 'co.com', 'co.com'])
    expect([twinOf('example.in', 'example.in'), twinOf('www.example.in', 'example.in'), twinOf('plots.example.in', 'example.in')]).toEqual(['www.example.in', 'example.in', null])
  })
  it('names records the way DNS panels want them', () => {
    expect(['example.in', 'www.example.in', '_vercel.example.in.'].map((n) => recordName(n, 'example.in'))).toEqual(['@', 'www', '_vercel'])
  })
  it('moves from waiting to verified to live, and does not drop a working site for one bad answer', () => {
    const r = (verified: boolean, misconfigured: boolean, serving: boolean) => ({ verified, misconfigured, serving, records: [] })
    expect(domainStatus('waiting_dns', r(false, true, false)).status).toBe('waiting_dns')
    expect(domainStatus('waiting_dns', r(true, false, false)).status).toBe('verified')
    expect(domainStatus('verified', r(true, false, true))).toEqual({ status: 'live', error: null })
    expect(domainStatus('live', r(true, true, false))).toEqual({ status: 'live', error: 'dns_changed' })
  })
})

describe('bot check', () => {
  beforeAll(() => { process.env.SUPABASE_SECRET_KEY ??= 'test' })
  const solve = (ticket: string) => { for (let n = 0; ; n++) if (goodProof(createHash('sha256').update(`${ticket}.${n}`).digest())) return String(n) }
  it('accepts a solved ticket, once people have had time to type', () => {
    const start = 1_800_000_000_000
    const ticket = makeTicket('a.example', start)
    const proof = solve(ticket)
    expect(checkTicket('a.example', ticket, proof, start + 5000)).toBe(true)
    expect(checkTicket('a.example', ticket, proof, start + 500)).toBe(false)
    expect(checkTicket('a.example', ticket, proof, start + 3 * 3_600_000)).toBe(false)
    expect(checkTicket('b.example', ticket, proof, start + 5000)).toBe(false)
    expect(checkTicket('a.example', ticket.replace(/^./, 'z'), proof, start + 5000)).toBe(false)
    expect(checkTicket('a.example', ticket, '', start + 5000)).toBe(false)
  })
})

it('groups times by day and calls a day full only when every time is', () => {
  const s = (date: string, full: boolean) => ({ id: date, date, from: '10:00', to: '11:00', full })
  expect(byDay([s('1', true), s('1', false), s('2', true)]).map((d) => [d.date, d.slots.length, d.full])).toEqual([['1', 2, false], ['2', 1, true]])
})
it('keeps a description from closing the script tag', () => expect(jsonLd({ d: '</script><b>' }).__html).not.toContain('<'))
it('writes a WhatsApp number without its plus sign', () => expect(whatsappLink('+919000000011')).toBe('https://wa.me/919000000011'))
