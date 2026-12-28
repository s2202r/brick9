/** A dealer sells for others, a developer sells what they build. Null is a business without property. */
export const PROPERTY_ROLES = ['dealer', 'developer'] as const
export type PropertyRole = (typeof PROPERTY_ROLES)[number]
/** What a new business picks at sign-up. "service" needs at least one trade. */
export const BUSINESS_KINDS = [...PROPERTY_ROLES, 'service'] as const
export type BusinessKind = (typeof BUSINESS_KINDS)[number]
export const roleOf = (kind: BusinessKind): PropertyRole | null => (kind === 'service' ? null : kind)

/** What a price is for. The database knows the same list. */
export const PRICE_UNITS = ['job', 'sqft', 'day', 'visit', 'room', 'month', 'item'] as const
export type PriceUnit = (typeof PRICE_UNITS)[number]
export const MAX_WORK_PHOTOS = 6

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/
/** "/professionals/<trade>/<state>/<district>/<city>/<area>". "all" stands for every trade. */
export const proPath = (trade: string | null, path: { slug: string }[]): string => ['/professionals', ...(trade || path.length > 0 ? [trade ?? 'all'] : []), ...path.map((p) => p.slug)].join('/')
/** The words after /professionals in an address, or null when they cannot be a trade and a place. */
export function readProPath(parts: string[]): { trade: string | null; path: string[] } | null {
  if (parts.length > 5 || !parts.every((p) => p.length <= 120 && SLUG.test(p))) return null
  const [first, ...path] = parts
  return { trade: !first || first === 'all' ? null : first, path }
}
