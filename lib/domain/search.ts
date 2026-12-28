import { GROUP_KEYS, inGroup, type Group } from './property'
import type { Facing, ProjectStage, PropertyType } from './types'

export type Named = { name_en: string; name_hi: string }
export type Place = Named & { id: string; slug: string }
/** Everything about a plot that anyone may see. */
export type PublicPlot = {
  id: string; code: string; size: number; unit: Named; sqm: number; pricePaise: number | null; ratePaise: number | null
  roadM: number | null; frontM: number | null; depthM: number | null; facing: Facing | null
  lat: number | null; lng: number | null; publishedAt: string; photo: string | null; area: Place; city: Place
  type: PropertyType; bedrooms: number | null; bathrooms: number | null; floorNo: number | null; floors: number | null; parking: number | null; furnishing: 'unfurnished' | 'semi' | 'full' | null; builtSqm: number | null
  /** Only a project has these. `size` is then the land of the whole project. */
  name: string | null; developer: string | null; stage: ProjectStage | null; unitTypes: PropertyType[]; priceToPaise: number | null; unitCount: number | null; launchOn: string | null
  possessionOn: string | null; /** The price is one month's rent. */ forRent: boolean; depositPaise: number | null; maintenancePaise: number | null; minMonths: number | null; project: { id: string; code: string; name: string } | null
}

export const FT = 0.3048
export const SQFT_IN_SQM = FT * FT
export const feet = (metres: number) => Math.round(metres / FT)
export const sqft = (sqm: number) => Math.round(sqm / SQFT_IN_SQM)

const slugify = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
export const areaPath = (city: Place, area: Place) => `/${city.slug}/${area.slug}`
/** The size is there to read. Only the code at the end finds the plot, so an old size still leads to it. */
export function plotPath(p: Pick<PublicPlot, 'city' | 'area' | 'size' | 'unit' | 'code' | 'type' | 'name' | 'bedrooms'>) {
  const words = p.type === 'project' ? (p.name ?? '') : `${p.size} ${p.unit.name_en}${p.type === 'plot' ? '' : ` ${p.bedrooms ? `${p.bedrooms} bhk ` : ''}${p.type}`}`
  // A name in another script leaves no letters; then the code stands alone.
  return `${areaPath(p.city, p.area)}/${[slugify(words), p.code].filter(Boolean).join('-')}`
}
export const codeFromSlug = (slug: string) => /(?:^|-)(p-\d+)$/.exec(slug)?.[1] ?? null

export const SORTS = ['new', 'low', 'high', 'big'] as const
export const PRICE_STEPS = [5, 10, 15, 20, 25, 30, 40, 50, 75, 100, 200] as const // lakh
export const RENT_STEPS = [5, 10, 15, 20, 25, 30, 40, 50, 75, 100, 200, 500] as const // thousand for a month
export const ROAD_STEPS = [12, 18, 20, 25, 30, 40] as const // feet
export const BED_STEPS = [1, 2, 3, 4, 5] as const
/** `rent` is null while both are shown. Prices are in lakh, for rent in thousand. */
export type Filters = { rent: boolean | null; type: Group | null; beds: number | null; city: string | null; areas: string[]; min: number | null; max: number | null; sizeMin: number | null; sizeMax: number | null; road: number | null; sort: (typeof SORTS)[number]; view: 'list' | 'map' }
type Query = Record<string, string | string[] | undefined>

export function readFilters(query: Query): Filters {
  const one = (key: string) => { const v = query[key]; return (Array.isArray(v) ? v[0] : v)?.trim() ?? '' }
  const number = (key: string) => { const n = Number(one(key)); return one(key) !== '' && Number.isFinite(n) && n > 0 && n < 1e9 ? n : null }
  const slug = (v: string) => /^[a-z0-9-]{1,100}$/.test(v)
  const areas = [query.area].flat().filter((v): v is string => typeof v === 'string' && slug(v))
  return {
    rent: one('for') === 'rent' ? true : one('for') === 'buy' ? false : null, type: GROUP_KEYS.find((g) => g === one('type')) ?? null, beds: BED_STEPS.find((n) => n === number('beds')) ?? null,
    city: slug(one('city')) ? one('city') : null, areas: [...new Set(areas)].slice(0, 30),
    min: number('min'), max: number('max'), sizeMin: number('smin'), sizeMax: number('smax'), road: number('road'),
    sort: SORTS.find((s) => s === one('sort')) ?? 'new', view: one('view') === 'map' ? 'map' : 'list',
  }
}

/** The same filters as an address, so a search can be shared. Leaves out whatever is at its default. */
export function filterQuery(f: Partial<Filters>): string {
  const q = new URLSearchParams()
  if (f.rent !== null && f.rent !== undefined) q.set('for', f.rent ? 'rent' : 'buy')
  if (f.type) q.set('type', f.type)
  if (f.city) q.set('city', f.city)
  for (const a of f.areas ?? []) q.append('area', a)
  for (const [key, value] of [['min', f.min], ['max', f.max], ['smin', f.sizeMin], ['smax', f.sizeMax], ['road', f.road], ['beds', f.beds]] as const) if (value) q.set(key, String(value))
  if (f.sort && f.sort !== 'new') q.set('sort', f.sort)
  if (f.view === 'map') q.set('view', 'map')
  const text = q.toString()
  return text && `?${text}`
}

export const filterCount = (f: Filters) => f.areas.length + [f.min, f.max, f.sizeMin, f.sizeMax, f.road, f.beds, f.type, f.rent].filter((v) => v !== null).length

/** How many listings there are of each sort, small enough to send with the page, so the search can say what it will find before it is pressed. */
export type Tally = { groups: Group[]; rent: boolean; area: string; step: number | null; n: number }[]
export function tally(plots: PublicPlot[]): Tally {
  const rows = new Map<string, Tally[number]>()
  for (const p of plots) {
    const groups = GROUP_KEYS.filter((g) => inGroup(p, g))
    const step = p.pricePaise === null ? null : (p.forRent ? RENT_STEPS : PRICE_STEPS).find((n) => p.pricePaise! <= n * unitOf(p.forRent)) ?? null
    const key = [groups.join(), p.forRent, p.area.slug, step].join('|')
    const row = rows.get(key) ?? { groups, rent: p.forRent, area: p.area.slug, step, n: 0 }
    row.n += 1; rows.set(key, row)
  }
  return [...rows.values()]
}
export const countTally = (rows: Tally, f: { rent: boolean; type: Group | null; area: string; max: number | null }) => rows.filter((r) => r.rent === f.rent && (!f.type || r.groups.includes(f.type)) && (!f.area || r.area === f.area) && (f.max === null || (r.step !== null && r.step <= f.max))).reduce((n, r) => n + r.n, 0)

const LAKH_PAISE = 10_000_000
const THOUSAND_PAISE = 100_000
const unitOf = (rent: boolean) => (rent ? THOUSAND_PAISE : LAKH_PAISE)
/** "From 45 lakh" has no upper end. */
const highest = (p: PublicPlot) => p.priceToPaise ?? (p.type === 'project' ? Infinity : p.pricePaise!)
/** `unitFactor` turns the size typed by the visitor into square metres. */
export function searchPlots(plots: PublicPlot[], f: Filters, unitFactor: number): PublicPlot[] {
  // A hair of slack, so "150" still finds a plot stored as 150 after rounding.
  const slack = 0.01
  // A price without a choice means a price to buy: 50 lakh says nothing about a month's rent.
  const rent = f.rent ?? (f.min !== null || f.max !== null ? false : null)
  const unit = unitOf(rent === true)
  const found = plots.filter((p) =>
    (!f.city || p.city.slug === f.city) &&
    (f.areas.length === 0 || f.areas.includes(p.area.slug)) &&
    (rent === null || p.forRent === rent) &&
    (f.type === null || inGroup(p, f.type)) &&
    (f.beds === null || (p.bedrooms !== null && p.bedrooms >= f.beds)) &&
    (f.min === null || (p.pricePaise !== null && highest(p) >= f.min * unit)) &&
    (f.max === null || (p.pricePaise !== null && p.pricePaise <= f.max * unit)) &&
    // The size of a project is its whole land, which says nothing about a unit in it.
    ((f.sizeMin === null && f.sizeMax === null) || p.type !== 'project') &&
    (f.sizeMin === null || p.sqm >= f.sizeMin * unitFactor - slack) &&
    (f.sizeMax === null || p.sqm <= f.sizeMax * unitFactor + slack) &&
    (f.road === null || (p.roadM !== null && feet(p.roadM) >= f.road)))
  const by: Record<Filters['sort'], (a: PublicPlot, b: PublicPlot) => number> = {
    new: (a, b) => b.publishedAt.localeCompare(a.publishedAt), low: (a, b) => (a.pricePaise ?? 1e15) - (b.pricePaise ?? 1e15), high: (a, b) => (b.pricePaise ?? 0) - (a.pricePaise ?? 0), big: (a, b) => b.sqm - a.sqm,
  }
  return found.toSorted((a, b) => by[f.sort](a, b) || a.code.localeCompare(b.code))
}

/** Same city, and to buy or to rent like this one; the same kind first, then the same area, then the closest price. Never a project beside a unit. */
export function similarPlots(plots: PublicPlot[], to: PublicPlot, count = 3): PublicPlot[] {
  return plots.filter((p) => p.id !== to.id && p.city.id === to.city.id && p.forRent === to.forRent && (p.type === 'project') === (to.type === 'project'))
    .toSorted((a, b) => Number(b.type === to.type) - Number(a.type === to.type) || Number(b.area.id === to.area.id) - Number(a.area.id === to.area.id) || gap(a, to) - gap(b, to))
    .slice(0, count)
}

const gap = (a: PublicPlot, b: PublicPlot) => Math.abs((a.pricePaise ?? 0) - (b.pricePaise ?? 0))

export type MapTile = { z: number; x: number; y: number; left: number; top: number; size: number }
/** The street map pictures that cover a square, `widthM` across, around a point. Places and sizes are percent of the square. */
export function mapTiles(lat: number, lng: number, widthM: number): MapTile[] {
  const across = 40_075_017 * Math.cos((lat * Math.PI) / 180)
  // A picture is 256 pixels; at half to the whole of the square its words can be read on a phone.
  const z = Math.min(16, Math.max(3, Math.ceil(Math.log2(across / (widthM)))))
  const n = 2 ** z
  const size = (across / n / widthM) * 100
  const rad = (lat * Math.PI) / 180
  const [cx, cy] = [((lng + 180) / 360) * n, ((1 - Math.asinh(Math.tan(rad)) / Math.PI) / 2) * n]
  const half = 50 / size
  const tiles: MapTile[] = []
  for (let y = Math.max(0, Math.floor(cy - half)); y <= Math.min(n - 1, Math.floor(cy + half)); y++)
    for (let x = Math.floor(cx - half); x <= Math.floor(cx + half); x++) tiles.push({ z, x: ((x % n) + n) % n, y, left: 50 + (x - cx) * size, top: 50 + (y - cy) * size, size })
  return tiles
}

export type MapGroup = { x: number; y: number; codes: string[] }
/** Places approximate points on a square, north up, and joins the ones that would overlap. x and y run from 0 to 100. */
export function layoutMap(plots: PublicPlot[], join = 13): { groups: MapGroup[]; widthM: number; tiles: MapTile[] } {
  const points = plots.filter((p) => p.lat !== null && p.lng !== null).map((p) => ({ code: p.code, lat: p.lat!, lng: p.lng! }))
  if (points.length === 0) return { groups: [], widthM: 0, tiles: [] }
  const mid = (v: number[]) => (Math.min(...v) + Math.max(...v)) / 2
  const [lat0, lng0] = [mid(points.map((p) => p.lat)), mid(points.map((p) => p.lng))]
  const metres = points.map((p) => ({ code: p.code, e: (p.lng - lng0) * 111_320 * Math.cos((lat0 * Math.PI) / 180), n: (p.lat - lat0) * 111_320 }))
  // Never closer than 3 km across: the points are only true to within 800 m.
  const widthM = Math.max(3000, 2.5 * Math.max(...metres.flatMap((p) => [Math.abs(p.e), Math.abs(p.n)])))
  const groups: MapGroup[] = []
  for (const p of metres) {
    const [x, y] = [50 + (p.e / widthM) * 100, 50 - (p.n / widthM) * 100]
    const near = groups.find((g) => Math.hypot(g.x - x, g.y - y) < join)
    if (near) near.codes.push(p.code)
    else groups.push({ x, y, codes: [p.code] })
  }
  return { groups, widthM, tiles: mapTiles(lat0, lng0, widthM) }
}
