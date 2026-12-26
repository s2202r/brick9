import type { Metadata } from 'next'
import Link from 'next/link'
import { PriceCard } from '@/components/platform/price'
import { Button } from '@/components/ui/button'
import { getT } from '@/lib/server/lang'

export const generateMetadata = async (): Promise<Metadata> => { const t = await getT(); return { title: t('market.pricing'), description: `${t('market.pricingTitle')}. ${t('market.pricingHelp')}` } }

export default async function Pricing() {
  const t = await getT()
  return (
    <div className="mx-auto max-w-2xl px-4 pt-10 lg:pt-16">
      <h1 className="text-[1.75rem] leading-[1.05] font-extrabold lg:text-6xl">{t('market.pricingTitle')}</h1>
      <p className="mt-3 mb-8 text-lg text-ink-soft lg:text-xl">{t('market.pricingHelp')}</p>
      <PriceCard />
      <Button asChild size="lg" block className="mt-6"><Link href="/signup">{t('market.start')}</Link></Button>
    </div>
  )
}
