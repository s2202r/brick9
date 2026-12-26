import type { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'
import { cache } from 'react'
import { Listing } from '@/components/public/listing'
import { areaPath, readFilters } from '@/lib/domain/search'
import { getT } from '@/lib/server/lang'
import { oldAddress, siteInfo } from '@/lib/server/public'
import { getSite } from '@/lib/server/site'
import { jsonLd, origin, pageMeta, placeTitle } from '@/lib/server/website'

type Props = { params: Promise<{ site: string; city: string; area: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }

const find = cache(async (segment: string, citySlug: string, areaSlug: string) => {
  const site = await getSite(segment)
  const info = await siteInfo(site.tenantId)
  const city = info.cities.find((c) => c.slug === citySlug)
  const area = city?.areas.find((a) => a.slug === areaSlug)
  if (city && area) return { site, info, city, area }
  if ([citySlug, areaSlug].every((s) => /^[a-z0-9-]{1,100}$/.test(s))) {
    // A merged area, or an area under its city's old name.
    const moved = (await oldAddress(citySlug, areaSlug)) ?? (await oldAddress(citySlug).then((c) => c && `${c}/${areaSlug}`))
    if (moved && info.cities.some((c) => c.areas.some((a) => areaPath(c, a) === moved))) permanentRedirect(moved)
  }
  notFound()
})

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await params
  const [t, { site, info, city, area }] = [await getT(), await find(p.site, p.city, p.area)]
  return pageMeta(site, { title: placeTitle(site, info, t, city, area), absolute: true, path: areaPath(city, area), description: t('site.placeDescription', { place: `${t.place(area)}, ${t.place(city)}`, tenant: site.name }) })
}

export default async function Area({ params, searchParams }: Props) {
  const p = await params
  const [t, { site, city, area }] = [await getT(), await find(p.site, p.city, p.area)]
  const base = await origin(site)
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd({ '@type': 'BreadcrumbList', itemListElement: [[t.place(city), `/${city.slug}`], [t.place(area), areaPath(city, area)]].map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: base + path })) })} />
      <Listing site={site} t={t} heading={t('find.plotsIn', { place: t.place(area) })} path={areaPath(city, area)} filters={readFilters(await searchParams)} city={city} area={area} />
    </>
  )
}
