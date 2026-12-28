import type { PropertyType } from './types'

/* Property care: a dealer looks after a property for its owner. "Client" is the owner. */
/** What a dealer offers. A caretaker is a person who stays or comes; the regular report of that is a job of the kind "care". */
export const CARE_SERVICES = ['check', 'care', 'caretaker', 'work'] as const
export type CareService = (typeof CARE_SERVICES)[number]
export const CARE_KINDS = ['check', 'care', 'work'] as const
export type CareKind = (typeof CARE_KINDS)[number]
export const PLAN_KINDS = ['care', 'caretaker'] as const
export type PlanKind = (typeof PLAN_KINDS)[number]
export const HOURS = ['live_in', 'day', 'night', 'some_hours'] as const
export type Hours = (typeof HOURS)[number]

/** Anything but a whole project can be looked after. */
export const CARE_TYPES = ['plot', 'house', 'villa', 'floor', 'apartment', 'farmhouse', 'shop', 'office', 'warehouse'] as const satisfies readonly PropertyType[]
export type CareType = (typeof CARE_TYPES)[number]
/** Bare land, a building on its own land, or a unit in a building. The questions and photos follow from this. */
export const shapeOf = (type: CareType) => (type === 'plot' ? 'land' : ['floor', 'apartment', 'shop', 'office'].includes(type) ? 'unit' : 'house')
export const MONTHS = [1, 3, 6, 12] as const
export type Months = (typeof MONTHS)[number]

/** What a report can answer, in the order it is read. The database holds the lists too, in private.care_items; a test keeps the two equal. */
export const ITEMS = ['same_plot', 'road', 'occupied', 'boundary', 'building', 'doors', 'utilities', 'notices', 'size', 'layout', 'around', 'risks'] as const
export type CareItem = (typeof ITEMS)[number]
const INSIDE: CareItem[] = ['building', 'doors', 'utilities', 'notices']
export function itemsOf(kind: CareKind, type: CareType): readonly CareItem[] {
  if (kind === 'work') return []
  const shape = shapeOf(type)
  // The papers and the size are looked at once, the rest each time.
  const no: CareItem[] = [...(shape === 'land' ? INSIDE : []), ...(shape === 'unit' ? (['road', 'boundary'] as const) : []), ...(kind === 'care' ? (['same_plot', 'size', 'layout'] as const) : []), ...(kind === 'care' && shape === 'house' ? (['road'] as const) : [])]
  return ITEMS.filter((i) => !no.includes(i))
}
export const ANSWERS = ['ok', 'problem', 'unknown'] as const
export type CareAnswer = (typeof ANSWERS)[number]

export const CORNERS = ['corner1', 'corner2', 'corner3', 'corner4'] as const
export const SPOTS = [...CORNERS, 'front', 'back', 'door', 'inside', 'roof', 'meter', 'road', 'problem', 'before', 'after'] as const
export type Spot = (typeof SPOTS)[number]
const SEEN: Record<ReturnType<typeof shapeOf>, readonly Spot[]> = { land: [...CORNERS, 'road', 'problem'], house: ['front', 'door', 'back', 'inside', 'roof', 'meter', 'road', 'problem'], unit: ['front', 'door', 'inside', 'meter', 'problem'] }
export const spotsOf = (kind: CareKind, type: CareType): readonly Spot[] => (kind === 'work' ? ['before', 'after', 'problem'] : SEEN[shapeOf(type)])
/** Only what can be seen without a key. */
export const neededSpots = (kind: CareKind, type: CareType): readonly Spot[] => (kind === 'work' ? ['after'] : type === 'plot' ? CORNERS : ['front', 'door'])

export const PAPERS = ['ownership', 'permission', 'layout', 'other'] as const
export type CarePaper = (typeof PAPERS)[number]
export const STEPS = ['requested', 'quoted', 'accepted', 'assigned', 'started', 'submitted', 'sent', 'cancelled'] as const
export type CareStep = (typeof STEPS)[number]
export const PLAN_STEPS = ['requested', 'offered', 'active', 'paused', 'ended'] as const
export type PlanStep = (typeof PLAN_STEPS)[number]
export const METHODS = ['upi', 'bank', 'cash', 'other'] as const

/** What still stops an agent from handing in a report. The database asks the same before it accepts one. */
export function reportGaps(kind: CareKind, type: CareType, answers: { item: string; answer: string; note: string }[], spots: string[], summary: string) {
  const by = new Map(answers.map((a) => [a.item, a]))
  return {
    items: itemsOf(kind, type).filter((i) => { const a = by.get(i); return !a || (a.answer !== 'ok' && a.note.trim() === '') }),
    spots: neededSpots(kind, type).filter((s) => !spots.includes(s)),
    summary: kind === 'work' && summary.trim().length < 3,
  }
}

/** The worst answer decides what the owner reads first. */
export const verdict = (answers: { answer: string }[]): CareAnswer => (answers.some((a) => a.answer === 'problem') ? 'problem' : answers.some((a) => a.answer === 'unknown') ? 'unknown' : 'ok')

/** Opens the payment app with the amount filled in. The money goes from the owner to the dealer; nobody stands between. */
export function upiLink(address: string, name: string, paise: number, note: string): string {
  // Payment apps want %20, not +.
  const part = (k: string, v: string) => `${k}=${encodeURIComponent(v)}`
  return `upi://pay?${[part('pa', address), part('pn', name), part('am', (paise / 100).toFixed(2)), part('cu', 'INR'), part('tn', note.slice(0, 60))].join('&')}`
}
