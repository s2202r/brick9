import { PageHead } from '@/components/public/page-head'
import type { Metadata } from 'next'
import Link from 'next/link'
import { PriceCard } from '@/components/platform/price'
import { Button } from '@/components/ui/button'
import { getT } from '@/lib/server/lang'

export const generateMetadata = async (): Promise<Metadata> => { const t = await getT(); return { title: t('market.pricing'), description: `${t('market.pricingTitle')}. ${t('market.pricingHelp')}` } }

export default async function Pricing() {
  const t = await getT()
  return (
    <>
      <PageHead title={t('market.pricingTitle')} text={t('market.pricingHelp')} />
      <div className="relative z-10 mx-auto max-w-2xl px-4 pt-8 lg:-mt-16 lg:pt-0">
      <PriceCard />
      <Button asChild size="lg" block className="mt-6"><Link href="/signup">{t('market.start')}</Link></Button>
      </div>
    </>
  )
}
