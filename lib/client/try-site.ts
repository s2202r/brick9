import { BUSINESS_KINDS, type BusinessKind } from '@/lib/domain/trades'

export const COLOURS = ['#a53a20', '#1f6b4a', '#1d5fa8', '#8a5a00', '#7a2e4d', '#30424d'] as const

type Tried = { name: string; accent: string; kind?: BusinessKind }
const KEY = 'try-site'
/** What a dealer tried on the front page, kept in this tab until they open the business. It never leaves the phone by itself. */
export const keepTry = (v: Tried) => { try { sessionStorage.setItem(KEY, JSON.stringify(v)) } catch {} }
export const readTry = (): Tried | null => {
  try {
    const v = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Partial<Tried> | null
    return v && typeof v.name === 'string' && COLOURS.some((c) => c === v.accent) ? { name: v.name.slice(0, 80), accent: v.accent!, kind: BUSINESS_KINDS.find((k) => k === v.kind) } : null
  } catch { return null }
}
