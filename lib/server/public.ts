import 'server-only'
import { LANDS, PLAIN, WEATHERS } from '@/lib/domain/scene'
import { HERO_MODELS } from '@/lib/domain/hero'
import { unstable_cache } from 'next/cache'
import { cookies } from 'next/headers'
import { cache } from 'react'
import { z } from 'zod'
import type { PublicPlot } from '@/lib/domain/search'
import { DEALER_CHECKS } from '@/lib/domain/directory'
import { CARE_SERVICES } from '@/lib/domain/care'
import { PRICE_UNITS, PROPERTY_ROLES } from '@/lib/domain/trades'
import type { StateRule } from '@/lib/domain/rules'
import { FACINGS, FURNISHINGS, LAND_USES, PROJECT_STAGES, PROPERTY_TYPES } from '@/lib/domain/types'
import { VIDEO_KINDS } from '@/lib/domain/video'
import type { Json } from './database.types'
import { isLive } from './env'
import type { Site } from './site'
import { serviceClient } from './supabase'

/* The only way the public website reads anything. Each database function returns named safe columns for one tenant.
   Every cached answer is keyed and tagged with the tenant id. Any change made in the app clears it; otherwise it lives a minute. */
export const tenantTag = (tenantId: string) => `tenant:${tenantId}`

function cached<A extends string[], T>(name: string, read: (tenantId: string, ...args: A) => PromiseLike<{ data: Json; error: { message: string } | null }>, schema: z.ZodType<T>) {
  return cache(async (tenantId: string, ...args: A): Promise<T> => {
    const get = unstable_cache(async () => {
      const { data, error } = await read(tenantId, ...args)
      if (error) throw new Error(`${name} failed: ${error.message}`)
      return data
    }, // Raise the number when a shape changes: rows kept by the release before must not be read by this one.
    ['public-3', name, tenantId, ...args], { tags: [tenantTag(tenantId)], revalidate: 60 })
    return schema.parse(await get())
  })
}

const named = { name_en: z.string(), name_hi: z.string() }
const place = z.object({ id: z.string(), ...named, slug: z.string() })
const listed = z.object({
  id: z.string(), code: z.string(), size: z.number(), unit: z.object(named), sqm: z.number(), pricePaise: z.number().nullable(), ratePaise: z.number().nullable(),
  roadM: z.number().nullable(), frontM: z.number().nullable(), depthM: z.number().nullable(), facing: z.enum(FACINGS).nullable(),
  lat: z.number().nullable(), lng: z.number().nullable(), publishedAt: z.string(), photo: z.string().nullable(), area: place, city: place,
  // A new field needs a default: for a minute after a release the cache still holds rows saved without it.
  type: z.enum(PROPERTY_TYPES).default('plot'), bedrooms: z.number().nullable().default(null), bathrooms: z.number().nullable().default(null), floorNo: z.number().nullable().default(null), floors: z.number().nullable().default(null), parking: z.number().nullable().default(null), furnishing: z.enum(FURNISHINGS).nullable().default(null), builtSqm: z.number().nullable().default(null),
  name: z.string().nullable().default(null), developer: z.string().nullable().default(null), stage: z.enum(PROJECT_STAGES).nullable().default(null), unitTypes: z.array(z.enum(PROPERTY_TYPES)).default([]), priceToPaise: z.number().nullable().default(null), unitCount: z.number().nullable().default(null), launchOn: z.string().nullable().default(null), possessionOn: z.string().nullable().default(null),
  forRent: z.boolean().default(false), depositPaise: z.number().nullable().default(null), maintenancePaise: z.number().nullable().default(null), minMonths: z.number().nullable().default(null),
  project: z.object({ id: z.string(), code: z.string(), name: z.string() }).nullable().default(null),
}) satisfies z.ZodType<PublicPlot>

const rule = z.object({
  id: z.string(), locationId: z.string(), ruleType: z.enum(['buyer_limit', 'notice', 'stamp_duty']), buyerScope: z.enum(['any', 'outside_state']), landUses: z.array(z.enum(LAND_USES)), municipal: z.enum(['any', 'inside', 'outside']),
  maxSqm: z.number().nullable(), wording: z.string(), wordingEn: z.string(), wordingHi: z.string(), sourceUrl: z.string().nullable(), effectiveFrom: z.string().nullable(), effectiveTo: z.string().nullable(), lastChecked: z.string().nullable(), isActive: z.boolean(),
}) satisfies z.ZodType<StateRule>
export type PublicRule = z.infer<typeof rule>

const detailed = listed.extend({
  description: z.string(), landUse: z.enum(LAND_USES), insideMunicipal: z.boolean(), reraProject: z.string().nullable(), reraNumber: z.string().nullable(), photos: z.array(z.string()), videos: z.array(z.object({ kind: z.enum(VIDEO_KINDS), code: z.string() })).default([]),
  checkedOn: z.string().nullable(), papers: z.array(z.string()), state: z.object({ id: z.string(), ...named }), today: z.string(), rules: z.array(rule),
})
export type PlotDetail = z.infer<typeof detailed>

const city = place.extend({ isDefault: z.boolean(), unit: z.object({ ...named, factor: z.number() }).nullable(), areas: z.array(place) })
export type SiteCity = z.infer<typeof city>
const item = z.object({ id: z.string(), title: z.string(), place: z.string(), body: z.string() })
const offer = z.object({ name: z.string(), pricePaise: z.number().nullable(), per: z.enum(PRICE_UNITS) })
const tradeShape = z.object({ id: z.string(), slug: z.string(), ...named, offerings: z.array(offer.extend({ id: z.string(), detail: z.string() })) })
const place3d = z.object({ land: z.enum(LANDS), weather: z.enum(WEATHERS) })
const sceneShape = z.object({ home: place3d, head: place3d.nullable() }).default({ home: PLAIN, head: null })
const ratingShape = z.object({ n: z.number(), stars: z.number() }).nullable().default(null)
const info = z.object({
  scene: sceneShape,
  social: z.object({ instagram: z.string(), facebook: z.string(), youtube: z.string(), x: z.string(), linkedin: z.string() }).partial().default({}),
  about: z.string(), legalName: z.string(), address: z.string(), email: z.string().nullable(), whatsapp: z.string().nullable(), hasLogo: z.boolean(), hasIcon: z.boolean().default(false), slides: z.number().default(0), pages: z.array(z.string()).default([]), testimonials: z.array(item).default([]), jobs: z.array(item).default([]), units: z.array(z.object({ ...named, factor: z.number() })).default([]),
  services: z.array(z.object({ id: z.string(), kind: z.enum(CARE_SERVICES), name: z.string(), detail: z.string(), pricePaise: z.number().nullable(), months: z.number().nullable() })).default([]),
  rating: ratingShape, reviews: z.array(z.object({ id: z.string(), stars: z.number(), body: z.string(), name: z.string(), reply: z.string(), on: z.string(), about: z.enum(['quote', 'deal', 'care']) })).default([]),
  trades: z.array(tradeShape).default([]), works: z.array(z.object({ id: z.string(), title: z.string(), detail: z.string(), place: z.string(), year: z.number().nullable(), photos: z.number(), trade: z.string() })).default([]),
  heroModel: z.enum(HERO_MODELS).default('town'), heroPlots: z.array(z.string()).default([]), assetVersion: z.number(), areaTitle: z.string(),
  rera: z.array(z.object({ number: z.string(), ...named })), cities: z.array(city),
})
export type SiteInfo = z.infer<typeof info>
export type SiteTrade = SiteInfo['trades'][number]
export type SiteReview = SiteInfo['reviews'][number]
export type SiteWork = SiteInfo['works'][number]

export const siteInfo = cached('site', (t) => serviceClient().rpc('public_site', { p_tenant: t }), info)
export const livePlots = cached('plots', (t) => serviceClient().rpc('public_plots', { p_tenant: t }), z.array(listed))
export const livePlot = cached('plot', (t, code: string) => serviceClient().rpc('public_plot', { p_tenant: t, p_code: code }), detailed.nullable())
export const oldAddress = async (citySlug: string, areaSlug = ''): Promise<string | null> => {
  const { data, error } = await serviceClient().rpc('public_redirect', { p_city: citySlug, p_area: areaSlug })
  if (error) throw new Error(error.message)
  const to = z.object({ city: z.string(), area: z.string().optional() }).nullable().parse(data)
  return to && `/${to.city}${to.area ? `/${to.area}` : ''}`
}

/** What the admin set for everybody. Any change made in the app clears it. */
const ofPlatform = (name: 'platform_terms' | 'platform_look') => unstable_cache(async () => {
  const { data, error } = await serviceClient().rpc(name)
  if (error) throw new Error(error.message)
  return data
}, ['platform-1', name], { tags: ['platform'], revalidate: 60 })

const terms = z.object({ pricePaise: z.number().nullable(), days: z.number(), freeCredits: z.number(), gstBps: z.number().nullable(), open: z.boolean(), care: z.object({ check: z.number(), care: z.number(), work: z.number() }).default({ check: 1, care: 1, work: 1 }), trade: z.number().default(1),
  seller: z.object({ name: z.string(), address: z.string(), gstin: z.string().optional(), state: z.string().optional(), stateCode: z.string().optional(), email: z.string().optional(), phone: z.string().optional() }).nullable() })
/** Price, duration and free credits, as the platform has set them. The same for everybody. */
export const platformTerms = cache(async () => terms.parse(await ofPlatform('platform_terms')()))

const platformLookShape = z.object({ accent: z.string().nullable(), logo: z.string().nullable(), icon: z.string().nullable(), slides: z.array(z.string()), version: z.number(), scene: sceneShape, tagline: z.string().default(''), showName: z.boolean().default(true) })
/** The platform website's own look, as its admin set it. Read fresh before a change; pages use `platformLook`. */
export async function readPlatformLook() {
  const { data, error } = await serviceClient().rpc('platform_look')
  if (error) throw new Error(error.message)
  return platformLookShape.parse(data)
}
export const platformLook = cache(async () => platformLookShape.parse(await ofPlatform('platform_look')()))

export async function readPlatformPicture(what: string): Promise<Buffer | null> {
  if (!isBrandPicture(what)) return null
  const look = await platformLook()
  const path = what === 'logo' ? look.logo : what === 'icon' ? look.icon : look.slides[Number(what.slice(-1)) - 1]
  if (!path) return null
  const { data } = await serviceClient().storage.from('brand').download(path)
  return data && Buffer.from(await data.arrayBuffer())
}

const step = z.object({ ...named, slug: z.string(), level: z.enum(['state', 'district', 'city', 'area']) })
const dealer = z.object({ role: z.enum(PROPERTY_ROLES).default('dealer'), name: z.string(), host: z.string(), rating: ratingShape, logo: z.boolean(), version: z.number(), accent: z.string(), live: z.number(), verifiedOn: z.string().nullable(), checks: z.array(z.enum(DEALER_CHECKS)), places: z.array(z.object(named)) })
const directory = z.object({
  path: z.array(step), shown: z.array(step), children: z.array(z.object({ ...named, slug: z.string(), dealers: z.number() })), dealers: z.array(dealer),
  plots: z.array(listed.extend({ lat: z.null().default(null), lng: z.null().default(null), dealer: z.object({ name: z.string(), host: z.string(), verified: z.boolean() }) })),
}).nullable()
export type Dealer = z.infer<typeof dealer>
/** Dealers and live properties of one place, for the platform's own website. This is the one answer about several tenants: only those who are listed, and only what their own websites show anyway. Sample dealers stay out of the live site. */
export const dealerDirectory = cache(async (...path: string[]) => {
  const get = unstable_cache(async () => {
    const { data, error } = await serviceClient().rpc('public_directory', { p_path: path, p_samples: !isLive() })
    if (error) throw new Error(`directory failed: ${error.message}`)
    return data
  }, ['directory-1', ...path], { tags: ['directory'], revalidate: 60 })
  return directory.parse(await get())
})
const hits = z.object({ places: z.array(z.object({ path: z.array(step), dealers: z.number() })), dealers: z.array(z.object({ name: z.string(), host: z.string(), verified: z.boolean() })) })
export async function searchDealers(text: string) {
  const { data, error } = await serviceClient().rpc('public_dealer_search', { p_text: text, p_samples: !isLive() })
  if (error) throw new Error(error.message)
  return hits.parse(data)
}

const professional = z.object({ name: z.string(), host: z.string(), logo: z.boolean(), version: z.number(), accent: z.string(), verifiedOn: z.string().nullable(), checks: z.array(z.enum(DEALER_CHECKS)), works: z.number(), rating: ratingShape, trades: z.array(z.object(named)), offerings: z.array(offer), places: z.array(z.object(named)) })
const professionals = z.object({
  trade: z.object({ ...named, slug: z.string() }).nullable(), path: z.array(step), shown: z.array(step), trades: z.array(z.object({ ...named, slug: z.string(), n: z.number() })),
  children: z.array(z.object({ ...named, slug: z.string(), n: z.number() })), people: z.array(professional),
}).nullable()
export type Professional = z.infer<typeof professional>
/** Contractors, designers and the like in one place, under the same rules as the dealers. No trade means all of them. */
export const professionalDirectory = cache(async (trade: string | null, ...path: string[]) => {
  const get = unstable_cache(async () => {
    const { data, error } = await serviceClient().rpc('public_professionals', { p_trade: trade as string, p_path: path, p_samples: !isLive() })
    if (error) throw new Error(`professionals failed: ${error.message}`)
    return data
  }, ['professionals-1', trade ?? '', ...path], { tags: ['directory'], revalidate: 60 })
  return professionals.parse(await get())
})
const proHits = z.object({ places: z.array(z.object({ path: z.array(step), dealers: z.number() })), people: z.array(z.object({ name: z.string(), host: z.string(), verified: z.boolean() })) })
export async function searchProfessionals(text: string, trade: string | null) {
  const { data, error } = await serviceClient().rpc('public_professional_search', { p_text: text, p_trade: trade as string, p_samples: !isLive() })
  if (error) throw new Error(error.message)
  return proHits.parse(data)
}

const openTimes = z.object({ buyerBps: z.number(), rentBps: z.number(), slots: z.array(z.object({ id: z.string(), date: z.string(), from: z.string(), to: z.string(), full: z.boolean() })) })
export type OpenSlot = z.infer<typeof openTimes>['slots'][number]
/** Never cached: a seat may go at any moment. */
export async function openSlots(tenantId: string) {
  const { data, error } = await serviceClient().rpc('public_slots', { p_tenant: tenantId })
  if (error) throw new Error(error.message)
  return openTimes.parse(data)
}

/** The city this visitor chose before, else the tenant's default. Null when the tenant has no city yet. */
export async function chosenCity(site: SiteInfo): Promise<SiteCity | null> {
  const slug = (await cookies()).get('city')?.value
  return site.cities.find((c) => c.slug === slug) ?? site.cities[0] ?? null
}

/** "logo", "icon", or "hero-1" to "hero-5". */
export const isBrandPicture = (what: string) => /^(logo|icon|hero-[1-5])$/.test(what)

/** "work-<id>-1" to "-6": a photo of finished work. */
export const readWorkPhoto = (what: string) => { const m = /^work-([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})-([1-6])$/.exec(what); return m && { id: m[1]!, no: Number(m[2]) } }

export async function readPicture(site: Site, what: string): Promise<Buffer | null> {
  const db = serviceClient()
  const work = readWorkPhoto(what)
  if (work) {
    const { data: path } = await db.rpc('public_work_photo', { p_tenant: site.tenantId, p_work: work.id, p_no: work.no })
    const { data } = path ? await db.storage.from('works').download(path) : { data: null }
    return data && Buffer.from(await data.arrayBuffer())
  }
  const brand = isBrandPicture(what)
  const { data: path } = brand ? await db.rpc('public_brand_image', { p_tenant: site.tenantId, p_kind: what }) : await db.rpc('public_photo', { p_tenant: site.tenantId, p_photo: what })
  if (!path) return null
  const { data } = await db.storage.from(brand ? 'brand' : 'plot-media').download(path)
  return data && Buffer.from(await data.arrayBuffer())
}

/** The full address search engines should keep. The main domain, even when the page is opened on another. */
export const siteOrigin = (site: Site, host: string) => (site.primaryHost ? `https://${site.primaryHost}` : `https://${host}`)
