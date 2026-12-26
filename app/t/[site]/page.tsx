import { PlotScene } from '@/components/plot/plot-scene'
import { fillTemplate } from '@/lib/domain/template'
import { t } from '@/lib/i18n'
import { getSite } from '@/lib/server/site'

/** A holding page. Phase 3 replaces it with the public site. */
export default async function Home({ params }: { params: Promise<{ site: string }> }) {
  const site = await getSite((await params).site)
  return (
    <main>
      <PlotScene frontM={12} depthM={12} roadM={6} scenery={site.scenery} labels={{ front: '', depth: '', road: null, alt: '' }} className="h-[46dvh] w-full" />
      <div className="mx-auto max-w-3xl px-4 py-8">
        <p className="text-xl font-bold">{site.name}</p>
        <h1 className="mt-2 text-4xl leading-tight font-bold">{fillTemplate(site.headline ?? '', { brand: site.name, city: site.defaultCity })}</h1>
        <p className="mt-3 text-ink-soft">{t('home.soon')}</p>
        {site.contactPhone && <a href={`tel:${site.contactPhone}`} className="mt-3 inline-flex min-h-11 items-center font-semibold text-accent-text">{site.contactPhone}</a>}
        {site.reraNumber && <p className="mt-6 text-base text-ink-soft">{t('site.rera', { number: site.reraNumber })}</p>}
      </div>
    </main>
  )
}
