import type { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'
import { cache } from 'react'
import { Listing } from '@/components/public/listing'
import { readFilters } from '@/lib/domain/search'
import { getT } from '@/lib/server/lang'
import { oldAddress, siteInfo } from '@/lib/server/public'
import { getSite } from '@/lib/server/site'
import { pageMeta, placeTitle } from '@/lib/server/website'

type Props = { params: Promise<{ site: string; city: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }

const find = cache(async (segment: string, slug: string) => {
  const site = await getSite(segment)
  const info = await siteInfo(site.tenantId)
  const city = info.cities.find((c) => c.slug === slug)
  if (city) return { site, info, city }
  const moved = /^[a-z0-9-]{1,100}$/.test(slug) ? await oldAddress(slug) : null
  if (moved && info.cities.some((c) => `/${c.slug}` === moved)) permanentRedirect(moved)
  notFound()
})

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await params
  const [t, { site, info, city }] = [await getT(), await find(p.site, p.city)]
  return pageMeta(site, { title: placeTitle(site, info, t, city), absolute: true, path: `/${city.slug}`, description: t('site.placeDescription', { place: t.place(city), tenant: site.name }) })
}

export default async function City({ params, searchParams }: Props) {
  const p = await params
  const [t, { site, city }] = [await getT(), await find(p.site, p.city)]
  return <Listing site={site} t={t} heading={t('find.plotsIn', { place: t.place(city) })} path={`/${city.slug}`} filters={readFilters(await searchParams)} city={city} />
}
