export const STAGES = ['new', 'contacted', 'visit_planned', 'visited', 'negotiating', 'won', 'lost'] as const
export type Stage = (typeof STAGES)[number]
/** "won" comes only from a deal, so nobody can pick it by hand. */
export const HAND_STAGES = STAGES.filter((s) => s !== 'won')
export const SOURCES = ['website', 'walk_in', 'phone'] as const

/** "30.3165, 78.0322" as pasted from a map app, or null. */
export function parseLatLng(text: string): { lat: number; lng: number } | null {
  const m = /^\s*(-?\d{1,2}(?:\.\d+)?)\s*[, ]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/.exec(text)
  if (!m) return null
  const [lat, lng] = [Number(m[1]), Number(m[2])]
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null
}
