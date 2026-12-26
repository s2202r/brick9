import type { Metadata } from 'next'
import { Legal } from '@/components/public/legal'
import { getT } from '@/lib/server/lang'
import { getSite } from '@/lib/server/site'
import { pageMeta } from '@/lib/server/website'

type Props = { params: Promise<{ site: string }> }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [t, site] = [await getT(), await getSite((await params).site)]
  return pageMeta(site, { title: t('site.terms'), description: t('site.description', { tenant: site.name }), path: '/terms' })
}

export default async function Terms({ params }: Props) {
  return <Legal segment={(await params).site} title="site.terms" parts={['terms.1', 'terms.2', 'terms.3', 'terms.4', 'terms.5']} />
}
