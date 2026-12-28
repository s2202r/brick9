import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { Listing } from '@/components/public/listing'
import { readFilters } from '@/lib/domain/search'
import { getT } from '@/lib/server/lang'
import { siteInfo } from '@/lib/server/public'
import { getSite } from '@/lib/server/site'
import { pageMeta } from '@/lib/server/website'

type Props = { params: Promise<{ site: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [t, site] = [await getT(), await getSite((await params).site)]
  const { cities } = await siteInfo(site.tenantId)
  // With one city, this page and the city's page are the same list.
  return pageMeta(site, { title: t('site.backToPlots'), description: t('site.description', { tenant: site.name }), path: cities.length === 1 ? `/${cities[0]!.slug}` : '/plots' })
}

export default async function Plots({ params, searchParams }: Props) {
  const t = await getT()
  const site = await getSite((await params).site)
  if (!site.sells) redirect('/')
  const { cities } = await siteInfo(site.tenantId)
  const filters = readFilters(await searchParams)
  const city = cities.length === 1 ? cities[0]! : null
  return <Listing site={site} t={t} heading={t('site.backToPlots')} path="/plots" filters={filters} city={city} />
}
