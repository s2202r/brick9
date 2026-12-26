import type { Metadata } from 'next'
import { Legal } from '@/components/public/legal'
import { getT } from '@/lib/server/lang'
import { getSite } from '@/lib/server/site'
import { pageMeta } from '@/lib/server/website'

type Props = { params: Promise<{ site: string }> }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [t, site] = [await getT(), await getSite((await params).site)]
  return pageMeta(site, { title: t('site.privacy'), description: t('site.description', { tenant: site.name }), path: '/privacy' })
}

export default async function Privacy({ params }: Props) {
  return <Legal segment={(await params).site} title="site.privacy" parts={['privacy.1', 'privacy.2', 'privacy.3', 'privacy.4', 'privacy.5', 'privacy.6']} />
}
