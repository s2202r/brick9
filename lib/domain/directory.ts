import { PROPERTY_TYPES, type PropertyType } from './types'

/** What the platform admin can have seen of a dealer. */
export const DEALER_CHECKS = ['identity', 'business', 'address', 'rera'] as const
export type DealerCheck = (typeof DEALER_CHECKS)[number]

export type DirectoryQuery = { show: 'dealers' | 'properties'; verified: boolean; type: PropertyType | null; /** Only developers with their own projects. */ developer: boolean; page: number; q: string }
type Raw = Record<string, string | string[] | undefined>
export function readDirectoryQuery(raw: Raw): DirectoryQuery {
  const one = (k: string) => { const v = raw[k]; return typeof v === 'string' ? v : '' }
  return {
    show: one('show') === 'properties' ? 'properties' : 'dealers', verified: one('verified') === '1', type: PROPERTY_TYPES.find((x) => x === one('type')) ?? null, developer: one('developer') === '1',
    page: /^[1-9]\d{0,2}$/.test(one('page')) ? Number(one('page')) : 1, q: one('q').trim().slice(0, 60),
  }
}

/** "/dealers/state/district/city/area", as far down as is known. */
export const directoryPath = (path: { slug: string }[]) => ['/dealers', ...path.map((p) => p.slug)].join('/')
export function directoryHref(path: { slug: string }[], q: Partial<DirectoryQuery>): string {
  const query = new URLSearchParams()
  if (q.show === 'properties') query.set('show', 'properties')
  if (q.verified) query.set('verified', '1')
  if (q.developer) query.set('developer', '1')
  if (q.type) query.set('type', q.type)
  if (q.page && q.page > 1) query.set('page', String(q.page))
  return directoryPath(path) + (query.size > 0 ? `?${query}` : '')
}
/** The words after /dealers in an address, or null when they cannot be a place. */
export const readPlacePath = (parts: string[]): string[] | null => (parts.length <= 4 && parts.every((p) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(p) && p.length <= 120) ? parts : null)
