import 'server-only'
import type { Metadata } from 'next'
import { fillTemplate } from '@/lib/domain/template'
import type { Translate } from '@/lib/i18n'
import { DICTIONARIES } from './lang'
import { requestHost, type Site } from './site'
import { siteOrigin, type SiteCity, type SiteInfo, type SiteTrade } from './public'

/** Safe inside a script tag: "<" cannot close it. */
export const jsonLd = (data: object) => ({ __html: JSON.stringify({ '@context': 'https://schema.org', ...data }).replaceAll('<', '\\u003c') })

export const origin = async (site: Site) => siteOrigin(site, (await requestHost()) ?? site.primaryHost ?? '')

export async function pageMeta(site: Site, m: { title: string; description: string; path: string; image?: string; absolute?: boolean }): Promise<Metadata> {
  const base = await origin(site)
  const image = `${base}${m.image ?? '/og/home'}`
  return {
    title: m.absolute ? { absolute: m.title } : m.title, description: m.description, alternates: { canonical: `${base}${m.path}` },
    openGraph: { title: m.title, description: m.description, url: `${base}${m.path}`, siteName: site.name, type: 'website', images: [{ url: image, width: 1200, height: 630 }] },
    twitter: { card: 'summary_large_image', images: [image] },
  }
}

export const placeTitle = (site: Site, info: SiteInfo, t: Translate, city: SiteCity, area?: SiteCity['areas'][number]) =>
  fillTemplate(area ? info.areaTitle : (site.homeTitle ?? '{brand}'), { brand: site.name, city: t.place(city), area: area && t.place(area) })
const STANDARD = new Set(Object.values(DICTIONARIES).map((words) => words['home.headline']))
/** The big line on the home page. The dealer's own words stay as written; the standard line follows the reader's language. */
export function headline(site: Site, t: Translate, city: SiteCity | null, trade?: SiteTrade): string {
  const own = site.headline && !STANDARD.has(site.headline) ? site.headline : null
  // A name in another script would look odd in the middle of the dealer's sentence.
  const latin = own && !/[\u0900-\u0dff]/.test(own)
  const text = fillTemplate(own ?? t(site.sells ? 'home.headline' : 'trades.headline'), { brand: site.name, trade: trade && t.place(trade), city: city && (latin ? city.name_en : t.place(city)) })
  // Without a city the sentence starts in the middle.
  if (!text) return site.name
  return text.charAt(0).toUpperCase() + text.slice(1)
}
/** What every new business starts with in the database. It speaks of property. */
const PLAIN_TITLE = '[Property in {city} | ]{brand}'
export const homeTitle = (site: Site, t: Translate, city: SiteCity | null, trade?: SiteTrade) => fillTemplate(!site.sells && site.homeTitle === PLAIN_TITLE ? t('trades.homeTitle') : (site.homeTitle ?? '{brand}'), { brand: site.name, trade: trade && t.place(trade), city: city && t.place(city) })
export const whatsappLink = (phone: string) => `https://wa.me/${phone.replace(/\D/g, '')}`
