import { GROUP_KEYS, GROUPS } from './property'
import type { PropertyType } from './types'

/** The 3D picture on top of a dealer's home page: a town of own listings, one listing, a town with nobody's listings, or none. */
export const HERO_MODELS = ['town', 'one', 'plain', 'off'] as const
export type HeroModel = (typeof HERO_MODELS)[number]
export const MAX_HERO = 6

/** The listings to show: those the owner picked that are still there, or else the newest, one for each button of the search first, so that every button lights something in the town. */
export function heroListings<T extends { id: string; type: PropertyType }>(model: HeroModel, picked: string[], live: T[]): T[] {
  if (model === 'plain' || model === 'off') return []
  const chosen = picked.flatMap((id) => live.find((p) => p.id === id) ?? [])
  const kinds = new Set<string>()
  const groupOf = (type: PropertyType) => GROUP_KEYS.find((g) => (GROUPS[g] as readonly PropertyType[]).includes(type))!
  const firsts = live.filter((p) => !kinds.has(groupOf(p.type)) && kinds.add(groupOf(p.type)))
  const all = chosen.length > 0 ? chosen : [...firsts, ...live.filter((p) => !firsts.includes(p))]
  return all.slice(0, model === 'one' ? 1 : MAX_HERO)
}
