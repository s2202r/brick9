import type { Translate } from '@/lib/i18n'
import { formatPriceShort } from './money'
import type { ProjectStage, PropertyType } from './types'

const CARPET: PropertyType[] = ['floor', 'apartment', 'shop', 'office']
const HOMES: PropertyType[] = ['house', 'villa', 'floor', 'apartment', 'farmhouse']

/** Which questions make sense for a kind of property. The database drops the answers that do not fit. */
export const traits = (type: PropertyType) => ({
  project: type === 'project',
  /** Priced by its rate. Everything else has one whole price. */
  byRate: type === 'plot',
  /** The size is the inside of a unit, not land. */
  carpet: CARPET.includes(type),
  bedrooms: HOMES.includes(type),
  built: type !== 'plot' && type !== 'project',
  /** Its own piece of land, with a front and a depth. */
  land: type !== 'project' && !CARPET.includes(type),
})

/** What a visitor looks for, in five words instead of ten. */
export const GROUPS = { plots: ['plot'], homes: ['house', 'villa', 'farmhouse'], flats: ['apartment', 'floor'], shops: ['shop', 'office'], warehouses: ['warehouse'], projects: ['project'] } as const satisfies Record<string, readonly PropertyType[]>
export type Group = keyof typeof GROUPS
export const GROUP_KEYS = Object.keys(GROUPS) as Group[]
export const inGroup = (p: { type: PropertyType; unitTypes: PropertyType[] }, g: Group) => [p.type, ...p.unitTypes].some((x) => (GROUPS[g] as readonly PropertyType[]).includes(x))

type Kind = { type: PropertyType; name: string | null; bedrooms: number | null }
/** "3 BHK apartment", "Shop", or a project's own name. */
export const kindText = (p: Kind, t: Translate): string => p.name ?? (p.bedrooms ? t('kind.beds', { n: p.bedrooms, type: t(`type.${p.type}`) }) : t(`type.${p.type}`))

type Sized = Kind & { size: number; unit: { name_en: string; name_hi: string } }
export const sizeText = (p: Pick<Sized, 'size' | 'unit'>, t: Translate) => `${p.size.toLocaleString('en-IN')} ${t.place(p.unit)}`
/** What it is, in one line: "200 gaj plot", "3 BHK villa, 240 gaj", or a project's name. */
export const whatText = (p: Sized, t: Translate): string => (p.type === 'project' ? kindText(p, t) : p.type === 'plot' ? t('kind.plot', { size: sizeText(p, t) }) : `${kindText(p, t)}, ${sizeText(p, t)}`)

type Price = { type: PropertyType; pricePaise: number | null; priceToPaise?: number | null; /** The price is then for one month. */ forRent: boolean }
export function priceText(p: Price, t: Translate): string {
  const words = { lakh: t('unit.lakh'), crore: t('unit.crore') }
  if (p.pricePaise === null) return t('price.ask')
  const from = formatPriceShort(p.pricePaise, words)
  if (p.forRent) return t('price.month', { price: from })
  if (p.type !== 'project') return from
  return p.priceToPaise && p.priceToPaise > p.pricePaise ? `${from} – ${formatPriceShort(p.priceToPaise, words)}` : t('price.from', { price: from })
}

type Row = { property_type: PropertyType; name: string | null; bedrooms: number | null; price_paise?: number | null; price_to_paise?: number | null; for_rent: boolean }
/** A row of the staff app in the same words as the website. */
export const fromRow = (r: Row) => ({ type: r.property_type, name: r.name, bedrooms: r.bedrooms, pricePaise: r.price_paise ?? null, priceToPaise: r.price_to_paise ?? null, forRent: r.for_rent })
/** A rented property is let, not sold. */
export const statusKey = (r: { status: 'draft' | 'published' | 'paused' | 'sold' | 'archived'; for_rent: boolean }) => (r.status === 'sold' && r.for_rent ? 'plotStatus.rented' as const : `plotStatus.${r.status}` as const)
export const stageTone = (s: ProjectStage) => (s === 'ready' ? 'success' : s === 'coming_soon' ? 'warning' : 'accent') as 'success' | 'warning' | 'accent'

/** A town with nobody's property in it, for a business that has none online yet. No names and no prices, so nobody takes it for an offer. */
export const EMPTY_CITY = (['project', 'apartment', 'house', 'villa', 'warehouse', 'shop'] as const).map((type) => ({ key: type, type }))
