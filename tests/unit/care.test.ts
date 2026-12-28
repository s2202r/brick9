import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { besideLast } from '@/components/care/care-report'
import { CARE_TYPES, itemsOf, reportGaps, shapeOf, upiLink, verdict } from '@/lib/domain/care'

const ok = (item: string) => ({ item, answer: 'ok', note: '' })

describe('property care', () => {
  it('asks the same questions as the database', () => {
    const sql = readFileSync('supabase/migrations/20261230102400_care_all_property.sql', 'utf8')
    const example = { land: 'plot', house: 'villa', unit: 'shop' } as const
    const lists = [...sql.matchAll(/when '(check|care):(land|house|unit)' then array\[([^\]]*)\]/g)]
    expect(lists).toHaveLength(6)
    for (const [, kind, shape, list] of lists) expect(list!.split(',').map((x) => x.trim().replaceAll("'", ''))).toEqual([...itemsOf(kind as 'check', example[shape as 'land'])])
    for (const type of CARE_TYPES) expect(['land', 'house', 'unit']).toContain(shapeOf(type))
  })
  it('says what is missing from a report', () => {
    expect(reportGaps('care', 'plot', [], [], '').items).toHaveLength(5)
    const all = itemsOf('check', 'plot').map(ok)
    expect(reportGaps('check', 'plot', all, ['corner1', 'corner2', 'corner3', 'corner4'], '')).toEqual({ items: [], spots: [], summary: false })
    expect(reportGaps('check', 'plot', [...all.slice(1), { item: 'same_plot', answer: 'problem', note: ' ' }], ['corner1'], '')).toEqual({ items: ['same_plot'], spots: ['corner2', 'corner3', 'corner4'], summary: false })
    expect(reportGaps('work', 'plot', [], ['after'], 'ok')).toEqual({ items: [], spots: [], summary: true })
  })
  it('needs nothing from a building that takes a key', () => {
    expect(reportGaps('check', 'apartment', itemsOf('check', 'apartment').map(ok), ['front'], '')).toEqual({ items: [], spots: ['door'], summary: false })
    expect(itemsOf('care', 'shop')).not.toContain('boundary')
    expect(itemsOf('care', 'warehouse')).toContain('boundary')
  })
  it('lets the worst answer lead', () => {
    expect(verdict([ok('a')])).toBe('ok')
    expect(verdict([ok('a'), { answer: 'unknown' }])).toBe('unknown')
    expect(verdict([{ answer: 'unknown' }, { answer: 'problem' }])).toBe('problem')
  })
  it('writes a payment link that payment apps read', () => {
    expect(upiLink('namuna@upi', 'Namuna & Sons', 250050, 'Dekhbhal')).toBe('upi://pay?pa=namuna%40upi&pn=Namuna%20%26%20Sons&am=2500.50&cu=INR&tn=Dekhbhal')
  })
  it('lays a photo beside the one from the same corner', () => {
    const p = (spot: string, at: string) => ({ spot, at, url: `/${spot}-${at}` })
    const r = besideLast([p('corner1', '2'), p('corner1', '3'), p('corner2', '2'), p('problem', '2')], [p('corner1', '1'), p('problem', '1')])
    expect(r.map((x) => x.before?.at)).toEqual(['1', undefined, undefined, undefined])
  })
})
