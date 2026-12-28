import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { besideLast } from '@/components/care/care-report'
import { CARE_KINDS, itemsOf, reportGaps, upiLink, verdict } from '@/lib/domain/care'

const ok = (item: string) => ({ item, answer: 'ok', note: '' })

describe('property care', () => {
  it('asks the same questions as the database', () => {
    const sql = readFileSync('supabase/migrations/20261230102300_care.sql', 'utf8')
    const body = sql.slice(sql.indexOf('create function private.care_items'), sql.indexOf('-- ---', sql.indexOf('create function private.care_items')))
    for (const kind of CARE_KINDS.filter((k) => k !== 'work')) {
      const list = body.match(new RegExp(`'${kind}' then array\\[([^\\]]*)\\]`))![1]!
      expect(list.split(',').map((x) => x.trim().replaceAll("'", ''))).toEqual([...itemsOf(kind)])
    }
  })
  it('says what is missing from a report', () => {
    expect(reportGaps('care', [], [], '').items).toHaveLength(5)
    const all = itemsOf('check').map(ok)
    expect(reportGaps('check', all, ['corner1', 'corner2', 'corner3', 'corner4'], '')).toEqual({ items: [], spots: [], summary: false })
    expect(reportGaps('check', [...all.slice(1), { item: 'same_plot', answer: 'problem', note: ' ' }], ['corner1'], '')).toEqual({ items: ['same_plot'], spots: ['corner2', 'corner3', 'corner4'], summary: false })
    expect(reportGaps('work', [], ['after'], 'ok')).toEqual({ items: [], spots: [], summary: true })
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
