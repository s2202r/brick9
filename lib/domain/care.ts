/* Property care: a dealer looks at land for its owner. "Client" is the land owner. */
export const CARE_KINDS = ['check', 'care', 'work'] as const
export type CareKind = (typeof CARE_KINDS)[number]
export const MONTHS = [1, 3, 6, 12] as const
export type Months = (typeof MONTHS)[number]

/** What a report answers. The database holds the same list in private.care_items; a test keeps the two equal. */
export const ITEMS = ['same_plot', 'road', 'occupied', 'boundary', 'size', 'layout', 'around', 'risks'] as const
export type CareItem = (typeof ITEMS)[number]
export const itemsOf = (kind: CareKind): readonly CareItem[] => (kind === 'check' ? ITEMS : kind === 'care' ? (['occupied', 'boundary', 'road', 'around', 'risks'] as const) : [])
export const ANSWERS = ['ok', 'problem', 'unknown'] as const
export type CareAnswer = (typeof ANSWERS)[number]

export const CORNERS = ['corner1', 'corner2', 'corner3', 'corner4'] as const
export const SPOTS = [...CORNERS, 'road', 'problem', 'before', 'after'] as const
export type Spot = (typeof SPOTS)[number]
export const spotsOf = (kind: CareKind): readonly Spot[] => (kind === 'work' ? ['before', 'after', 'problem'] : [...CORNERS, 'road', 'problem'])
export const neededSpots = (kind: CareKind): readonly Spot[] => (kind === 'work' ? ['after'] : CORNERS)

export const PAPERS = ['ownership', 'permission', 'layout', 'other'] as const
export type CarePaper = (typeof PAPERS)[number]
export const STEPS = ['requested', 'quoted', 'accepted', 'assigned', 'started', 'submitted', 'sent', 'cancelled'] as const
export type CareStep = (typeof STEPS)[number]
export const PLAN_STEPS = ['requested', 'offered', 'active', 'paused', 'ended'] as const
export type PlanStep = (typeof PLAN_STEPS)[number]
export const METHODS = ['upi', 'bank', 'cash', 'other'] as const

/** What still stops an agent from handing in a report. The database asks the same before it accepts one. */
export function reportGaps(kind: CareKind, answers: { item: string; answer: string; note: string }[], spots: string[], summary: string) {
  const by = new Map(answers.map((a) => [a.item, a]))
  return {
    items: itemsOf(kind).filter((i) => { const a = by.get(i); return !a || (a.answer !== 'ok' && a.note.trim() === '') }),
    spots: neededSpots(kind).filter((s) => !spots.includes(s)),
    summary: kind === 'work' && summary.trim().length < 3,
  }
}

/** The worst answer decides what the land owner reads first. */
export const verdict = (answers: { answer: string }[]): CareAnswer => (answers.some((a) => a.answer === 'problem') ? 'problem' : answers.some((a) => a.answer === 'unknown') ? 'unknown' : 'ok')

/** Opens the payment app with the amount filled in. The money goes from the land owner to the dealer; nobody stands between. */
export function upiLink(address: string, name: string, paise: number, note: string): string {
  // Payment apps want %20, not +.
  const part = (k: string, v: string) => `${k}=${encodeURIComponent(v)}`
  return `upi://pay?${[part('pa', address), part('pn', name), part('am', (paise / 100).toFixed(2)), part('cu', 'INR'), part('tn', note.slice(0, 60))].join('&')}`
}
