import { Phone } from 'lucide-react'
import Link from 'next/link'
import { PlotScene } from '@/components/plot/plot-scene'
import { Button } from '@/components/ui/button'
import { LanguagePicker } from '@/components/ui/language'
import { fillTemplate } from '@/lib/domain/template'
import { getT } from '@/lib/server/lang'
import { getSite } from '@/lib/server/site'

/** A holding page. Phase 3 replaces it with the public site. */
export default async function Home({ params }: { params: Promise<{ site: string }> }) {
  const t = await getT()
  const site = await getSite((await params).site)
  return (
    <main className="mx-auto max-w-5xl pb-12 lg:px-8 lg:pt-6">
      <header className="absolute inset-x-0 top-0 z-10 mx-auto flex max-w-5xl items-center justify-between gap-3 p-4 lg:static lg:px-0">
        <p className="wide rounded-full bg-surface px-4 py-2 text-lg leading-tight font-extrabold shadow-soft lg:bg-transparent lg:px-0 lg:text-2xl lg:shadow-none">{site.name}</p>
        <LanguagePicker />
      </header>
      <PlotScene animate frontM={12} depthM={12} roadM={6} scenery={site.scenery} labels={{ front: '', depth: '', road: null, alt: '' }} className="h-[54dvh] w-full lg:rounded-xl" />
      <div className="card relative mx-3 -mt-14 rounded-xl p-6 shadow-lift lg:mx-10 lg:p-10">
        <h1 className="text-[2.5rem] leading-[1.05] font-extrabold lg:text-6xl">{fillTemplate(site.headline ?? '', { brand: site.name, city: site.defaultCity })}</h1>
        <p className="mt-3 text-lg text-ink-soft">{t('home.soon')}</p>
        {site.contactPhone && <Button asChild size="lg" className="mt-6 w-full sm:w-auto"><a href={`tel:${site.contactPhone}`}><Phone />{t('home.call')}: {site.contactPhone}</a></Button>}
        {site.reraNumber && <p className="mt-6 text-base text-ink-soft">{t('site.rera', { number: site.reraNumber })}</p>}
      </div>
      <p className="mt-6 text-center"><Link href="/app" prefetch={false} className="inline-flex min-h-11 items-center font-medium text-accent-text underline underline-offset-4">{t('home.staff')}</Link></p>
    </main>
  )
}
