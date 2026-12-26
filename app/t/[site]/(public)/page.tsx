import type { Metadata } from 'next'
import { ArrowRight, Phone } from 'lucide-react'
import Link from 'next/link'
import { cardGrid, PlotCard } from '@/components/public/plot-card'
import { QuickSearch } from '@/components/public/quick-search'
import { PlotScene } from '@/components/plot/plot-scene'
import { Button } from '@/components/ui/button'
import { areaPath } from '@/lib/domain/search'
import { getT } from '@/lib/server/lang'
import { chosenCity, livePlots, siteInfo } from '@/lib/server/public'
import { getSite } from '@/lib/server/site'
import { headline, homeTitle, jsonLd, origin, pageMeta } from '@/lib/server/website'

type Props = { params: Promise<{ site: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [t, site] = [await getT(), await getSite((await params).site)]
  const info = await siteInfo(site.tenantId)
  const city = info.cities[0] ?? null
  return pageMeta(site, { title: homeTitle(site, t, city), absolute: true, path: '/', description: info.about.slice(0, 155) || t('site.description', { tenant: site.name }) })
}

export default async function Home({ params }: Props) {
  const t = await getT()
  const site = await getSite((await params).site)
  const [info, plots] = await Promise.all([siteInfo(site.tenantId), livePlots(site.tenantId)])
  const city = await chosenCity(info)
  const here = city ? plots.filter((p) => p.city.id === city.id) : plots
  const areas = (city?.areas ?? []).map((a) => ({ ...a, count: here.filter((p) => p.area.id === a.id).length })).filter((a) => a.count > 0)
  const base = await origin(site)
  const hero = 'h-[38dvh] max-h-[36rem] min-h-64 w-full object-cover lg:h-[60dvh]'
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd({ '@type': 'RealEstateAgent', name: site.name, url: base, telephone: site.contactPhone ?? undefined, email: info.email ?? undefined, address: info.address || undefined, areaServed: info.cities.map((c) => c.name_en) })} />
      <section className="relative">
        {info.hasHero
          ? <img src={`/media/hero/960?v=${info.assetVersion}`} srcSet={`/media/hero/960?v=${info.assetVersion} 960w, /media/hero/1600?v=${info.assetVersion} 1600w`} sizes="100vw" alt="" fetchPriority="high" className={hero} />
          : <PlotScene keep="top" animate frontM={12} depthM={12} roadM={6} scenery={site.scenery} labels={{ front: '', depth: '', road: null, alt: '' }} className={hero} />}
        <div className="relative mx-auto -mt-16 max-w-6xl px-3 lg:-mt-40 lg:px-8">
          <div className="card rounded-xl p-5 shadow-lift sm:p-8 lg:max-w-2xl lg:p-10">
            <h1 className="text-[2.375rem] leading-[1.05] font-extrabold lg:text-6xl">{headline(site, t, city)}</h1>
            <p className="mt-3 text-lg text-ink-soft">{t('home.promise')}</p>
            {city && here.length > 0
              ? <QuickSearch city={city.slug} areas={areas.map((a) => ({ slug: a.slug, name: t.place(a) }))} />
              : site.contactPhone && <Button asChild size="lg" className="mt-6 w-full sm:w-auto"><a href={`tel:${site.contactPhone}`}><Phone />{t('home.call')}: {site.contactPhone}</a></Button>}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-14 px-4 pt-12 lg:space-y-20 lg:px-8 lg:pt-16">
        <section>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
            <h2 className="text-3xl font-extrabold">{t('home.newest')}</h2>
            {here.length > 0 && <Link href={city ? `/${city.slug}` : '/plots'} className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-accent-text">{t('home.seeAll', { n: here.length })}<ArrowRight className="size-5" aria-hidden /></Link>}
          </div>
          {here.length === 0 ? <p className="text-lg text-ink-soft">{t('find.noneYet')}</p> : <ul className={cardGrid}>{here.slice(0, 6).map((p, i) => <PlotCard key={p.id} plot={p} t={t} eager={i === 0} />)}</ul>}
        </section>

        {city && areas.length > 1 && (
          <section>
            <h2 className="mb-4 text-3xl font-extrabold">{t('home.areas')}</h2>
            <ul className="panel">
              {areas.map((a) => <li key={a.id}><Link href={areaPath(city, a)} className="flex min-h-16 items-center justify-between gap-4 text-lg font-semibold">{t.place(a)}<span className="tnum font-medium text-ink-soft">{t('find.found', { n: a.count })}</span></Link></li>)}
            </ul>
          </section>
        )}

        <section className="survey rounded-xl bg-accent px-5 py-8 text-on-accent sm:px-10 sm:py-12">
          <h2 className="text-3xl font-extrabold">{t('home.how')}</h2>
          <ol className="mt-6 grid gap-6 sm:grid-cols-3 sm:gap-10">
            {(['home.step1', 'home.step2', 'home.step3'] as const).map((key, i) => (
              <li key={key} className="flex gap-4 sm:block"><span aria-hidden className="tnum wide text-4xl leading-none font-extrabold sm:text-6xl">{i + 1}</span><p className="text-lg leading-snug font-medium sm:mt-3">{t(key)}</p></li>
            ))}
          </ol>
        </section>

        {info.about && <section className="lg:grid lg:grid-cols-[1fr_2fr] lg:gap-12"><h2 className="text-3xl font-extrabold">{t('site.about', { tenant: site.name })}</h2><p className="mt-3 max-w-[62ch] text-lg whitespace-pre-line lg:mt-0">{info.about}</p></section>}
      </div>
    </>
  )
}
