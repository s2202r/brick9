import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { showDate, showDateTime } from '@/lib/domain/time'
import { isClientKey, isPublicKey, LANGUAGES } from '@/lib/i18n'
import { DICTIONARIES, isMessageKey, translatorIn } from '@/lib/server/lang'

// The platform admin screens are for the platform's own staff and stay in English.
const adminOnly = (key: string) => key !== 'rules.checkedOn' && /^(admin|level|import|units|rules)\./.test(key)
const needed = Object.keys(DICTIONARIES['hi-Latn']).filter((k) => !adminOnly(k))
const holes = (text: string) => [...text.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort()

const sources = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? sources(join(dir, e.name)) : /\.tsx?$/.test(e.name) ? [join(dir, e.name)] : []))

describe('languages', () => {
  for (const { code } of LANGUAGES) {
    it(`${code} has every phrase, with the same blanks to fill`, () => {
      const words = DICTIONARIES[code]
      expect(needed.filter((k) => !words[k]?.trim())).toEqual([])
      expect(needed.filter((k) => holes(words[k]!).join() !== holes(DICTIONARIES['hi-Latn'][k]!).join())).toEqual([])
      expect(Object.keys(words).filter((k) => !isMessageKey(k))).toEqual([])
    })
  }

  it('sends client components every phrase they use', () => {
    const missing = [...sources('app'), ...sources('components')].flatMap((file) => {
      const text = readFileSync(file, 'utf8')
      if (!text.startsWith("'use client'")) return []
      return [...text.matchAll(/['`]([a-zA-Z]+\.[\w.$]*)/g)].map((m) => m[1]!).filter((k) => needed.some((n) => n.startsWith(k.split('$')[0]!)) && !(/public|forms\/(action|field)|components\/(plot|ui\/(sheet|language|states))/.test(file) && !/denied/.test(k) ? isPublicKey(k) : isClientKey(k))).map((k) => `${file}: ${k}`)
    })
    expect(missing).toEqual([])
  })

  it('never translates the login message, because operators deliver only registered wording', () => {
    expect(new Set(LANGUAGES.map((l) => DICTIONARIES[l.code]['otp.message'])).size).toBe(1)
  })

  it('writes dates in the language, always with the digits 0 to 9', () => {
    expect(showDate('2026-01-05', 'hi-Latn')).toBe('5 Jan 2026')
    for (const { code } of LANGUAGES) expect(showDateTime('2026-01-05T10:30:00Z', 'Asia/Kolkata', code)).toMatch(/5.*4:00/)
    expect(showDate('2026-01-05', 'hi')).toMatch(/जन/)
  })

  it('uses the Hindi name of a place only where Devanagari is read', () => {
    const place = { name_en: 'Sample', name_hi: 'नमूना' }
    expect(['hi', 'mr', 'en', 'gu'].map((l) => translatorIn(l as 'hi').place(place))).toEqual(['नमूना', 'नमूना', 'Sample', 'Sample'])
    expect(translatorIn('hi').place({ name_en: 'Sample', name_hi: null })).toBe('Sample')
  })
})
