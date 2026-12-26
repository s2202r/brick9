import type { Metadata } from 'next'
import { ArrowLeft, FileCheck2, MessageCircle, Phone, Scale } from 'lucide-react'
import Link from 'next/link'
import { notFound, permanentRedirect } from 'next/navigation'
import { cache } from 'react'
import { cardGrid, PlotCard, sizeText, trayPlot } from '@/components/public/plot-card'
import { PlotVideos } from '@/components/public/plot-videos'
import { RuleNotes } from '@/components/public/rules'
import { PlotActions } from '@/components/public/tray'
import { PlotPlan } from '@/components/plot/plot-plan'
import { PlotScene } from '@/components/plot/plot-scene'
import { Button } from '@/components/ui/button'
import { formatPriceShort, formatRupees } from '@/lib/domain/money'
import { applicableRules } from '@/lib/domain/rules'
import { areaPath, codeFromSlug, feet, plotPath, similarPlots, sqft, SQFT_IN_SQM } from '@/lib/domain/search'
import { showDate } from '@/lib/domain/time'
import type { Translate } from '@/lib/i18n'
import { getT } from '@/lib/server/lang'
import { livePlot, livePlots, siteInfo, type PlotDetail } from '@/lib/server/public'
import { getSite } from '@/lib/server/site'
import { jsonLd, origin, pageMeta, whatsappLink } from '@/lib/server/website'

type Props = { params: Promise<{ site: string; city: string; area: string; plot: string }> }

const find = cache(async (segment: string, slug: string) => {
  const site = await getSite(segment)
  const code = codeFromSlug(slug)
  const plot = code && (await livePlot(site.tenantId, code))
  if (!plot) notFound()
  return { site, plot }
})
const priceOf = (p: PlotDetail, t: Translate) => formatPriceShort(p.pricePaise, { lakh: t('unit.lakh'), crore: t('unit.crore') })
const titleOf = (p: PlotDetail, t: Translate) => t('site.plotTitle', { size: sizeText(p, t), place: `${t.place(p.area)}, ${t.place(p.city)}` })

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await params
  const [t, { site, plot }] = [await getT(), await find(p.site, p.plot)]
  const facts = [priceOf(plot, t), plot.roadM && t('plot.road', { n: feet(plot.roadM) }), plot.facing && `${t('plot.fact.facing')}: ${t(`facing.${plot.facing}`)}`].filter(Boolean).join(', ')
  return pageMeta(site, { title: titleOf(plot, t), description: `${titleOf(plot, t)}. ${facts}. ${plot.description}`.slice(0, 158).trim(), path: plotPath(plot), image: `/og/${plot.code}` })
}

export default async function PlotPage({ params }: Props) {
  const p = await params
  const [t, { site, plot }] = [await getT(), await find(p.site, p.plot)]
  const path = plotPath(plot)
  // One address for each plot: an old size, area or city in the link leads to the present one.
  if (`/${p.city}/${p.area}/${p.plot}` !== path) permanentRedirect(path)
  const [all, info, base] = await Promise.all([livePlots(site.tenantId), siteInfo(site.tenantId), origin(site)])
  const similar = similarPlots(all, plot)
  const ft = (m: number) => t('unit.ft', { n: feet(m) })
  const drawn = plot.frontM !== null && plot.depthM !== null
  const facts = [
    drawn && [t('plot.fact.dimensions'), `${feet(plot.frontM!)} × ${ft(plot.depthM!)}`],
    plot.roadM !== null && [t('plot.fact.road'), ft(plot.roadM)],
    plot.facing && [t('plot.fact.facing'), t(`facing.${plot.facing}`)],
  ].filter((f): f is [string, string] => !!f)
  const rules = applicableRules(plot.rules, { locationIds: plot.rules.map((r) => r.locationId), stateId: plot.state.id, buyerStateId: null, landUse: plot.landUse, insideMunicipal: plot.insideMunicipal, sqm: plot.sqm, today: plot.today })
  const listedCity = info.cities.some((c) => c.id === plot.city.id)
  const inSqft = Math.abs(plot.sqm / plot.size - SQFT_IN_SQM) < 0.001
  const ask = t('site.askAbout', { code: plot.code.toUpperCase(), tenant: site.name })

  return (
    <div className="pb-40 lg:pb-0">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd({
        '@type': 'Product', name: titleOf(plot, t), sku: plot.code.toUpperCase(), description: plot.description || undefined, image: plot.photos.length > 0 ? plot.photos.map((id) => `${base}/media/${id}/1600`) : `${base}/og/${plot.code}`,
        offers: { '@type': 'Offer', price: (plot.pricePaise / 100).toFixed(0), priceCurrency: 'INR', availability: 'https://schema.org/InStock', url: base + path, seller: { '@type': 'RealEstateAgent', name: site.name } },
      })} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd({ '@type': 'BreadcrumbList', itemListElement: [[t.place(plot.city), `/${plot.city.slug}`], [t.place(plot.area), areaPath(plot.city, plot.area)], [titleOf(plot, t), path]].map(([name, to], i) => ({ '@type': 'ListItem', position: i + 1, name, item: base + to })) })} />
      <div className="mx-auto max-w-6xl px-4 lg:px-8 lg:pt-3"><Link href={listedCity ? `/${plot.city.slug}` : '/plots'} className="inline-flex min-h-12 items-center gap-1.5 font-medium text-accent-text"><ArrowLeft className="size-5" aria-hidden />{t('site.backToPlots')}</Link></div>

      <div className="mx-auto max-w-6xl lg:grid lg:grid-cols-[minmax(0,1.55fr)_minmax(20rem,1fr)] lg:gap-x-12 lg:px-8">
        <div>
          {plot.photos.length > 0 && (
            <ul className="flex snap-x snap-mandatory gap-2 overflow-x-auto px-4 lg:px-0" aria-label={t('site.photos')} tabIndex={0}>
              {plot.photos.map((id, i) => (
                <li key={id} className={plot.photos.length > 1 ? 'w-[88%] shrink-0 snap-center lg:w-full' : 'w-full shrink-0'}>
                  <img src={`/media/${id}/960`} srcSet={`/media/${id}/480 480w, /media/${id}/960 960w, /media/${id}/1600 1600w`} sizes="(min-width: 1024px) 42rem, 92vw" alt={t('site.photoAlt', { n: i + 1, place: t.place(plot.area) })} fetchPriority={i === 0 ? 'high' : undefined} loading={i === 0 ? 'eager' : 'lazy'} className="aspect-[4/3] w-full rounded-lg object-cover" />
                </li>
              ))}
            </ul>
          )}
          <figure className={plot.photos.length > 0 ? 'mt-6' : undefined}>
            {drawn
              ? <PlotScene animate={plot.photos.length === 0} scenery={site.scenery} frontM={plot.frontM!} depthM={plot.depthM!} roadM={plot.roadM}
                  labels={{ front: ft(plot.frontM!), depth: ft(plot.depthM!), road: plot.roadM === null ? null : t('plot.road', { n: feet(plot.roadM) }), alt: plot.roadM === null ? t('plot.sceneAltNoRoad', { front: feet(plot.frontM!), depth: feet(plot.depthM!) }) : t('plot.sceneAlt', { front: feet(plot.frontM!), depth: feet(plot.depthM!), road: feet(plot.roadM) }) }}
                  className="aspect-[4/3] w-full lg:rounded-lg" />
              : <PlotPlan {...plot} className="aspect-[4/3] w-full lg:rounded-lg" />}
            <figcaption className="px-4 pt-2 text-base text-ink-soft lg:px-0">{t(drawn ? 'plot.sceneNote' : 'plot.planNote')}</figcaption>
          </figure>
        </div>

        <div className="px-4 pt-5 lg:row-span-2 lg:px-0 lg:pt-0">
          <div className="lg:sticky lg:top-8">
            <p className="font-medium text-ink-soft">{t.place(plot.area)}, {t.place(plot.city)} · {plot.code.toUpperCase()}</p>
            <h1 className="mt-1 leading-[1.05] font-extrabold"><span className="sr-only">{titleOf(plot, t)}, </span><span className="tnum text-[2.75rem] lg:text-6xl">{priceOf(plot, t)}</span></h1>
            <p className="tnum mt-2 text-xl font-semibold">{sizeText(plot, t)}{!inSqft && <span className="font-normal text-ink-soft"> ({t('site.sqft', { n: sqft(plot.sqm).toLocaleString('en-IN') })})</span>}</p>
            <p className="tnum text-ink-soft">{t('site.rate', { rate: formatRupees(plot.ratePaise), unit: t.place(plot.unit) })}</p>
            {facts.length > 0 && (
              <dl className="mt-5 flex border-y border-line-strong">
                {facts.map(([k, v], i) => <div key={k} className={i ? 'flex-1 border-l border-line py-3 pl-3' : 'flex-1 py-3'}><dt className="text-base text-ink-soft">{k}</dt><dd className="tnum font-semibold">{v}</dd></div>)}
              </dl>
            )}
            <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface px-4 pt-3 pb-safe lg:static lg:mt-6 lg:rounded-lg lg:border lg:p-5 lg:shadow-soft"><PlotActions plot={trayPlot(plot)} /></div>
            <div className="mt-4 flex flex-wrap gap-3">
              {site.contactPhone && <Button asChild variant="secondary" className="flex-1"><a href={`tel:${site.contactPhone}`}><Phone />{t('home.call')}</a></Button>}
              {info.whatsapp && <Button asChild variant="secondary" className="flex-1"><a href={`${whatsappLink(info.whatsapp)}?text=${encodeURIComponent(ask)}`} rel="noreferrer"><MessageCircle />WhatsApp</a></Button>}
            </div>
          </div>
        </div>

        <div className="min-w-0 space-y-9 px-4 pt-9 lg:px-0">
          {plot.videos.length > 0 && (
            <section>
              <h2 className="text-2xl font-bold">{t('plot.videos')}</h2>
              <PlotVideos videos={plot.videos} poster={plot.photos[0] ? `/media/${plot.photos[0]}/480` : null} />
            </section>
          )}
          <section>
            <h2 className="flex items-center gap-2 text-2xl font-bold"><FileCheck2 className="size-6 text-success" aria-hidden />{t('plot.papers')}</h2>
            {plot.checkedOn && <p className="mt-1 font-semibold text-success">{t('plot.papersChecked', { tenant: site.name, date: showDate(plot.checkedOn, t.lang) })}</p>}
            {plot.checkedOn && <ul className="mt-2 list-disc space-y-1 pl-5 marker:text-line-strong"><li>{t('plot.check.layout')}</li><li>{t('plot.check.title')}</li></ul>}
            {plot.reraProject && <p className="mt-2">{t('site.projectRera', { number: plot.reraProject })}</p>}
            <p className="mt-2 text-ink-soft">{t('plot.check.advice')}</p>
          </section>
          <section>
            <h2 className="flex items-center gap-2 text-2xl font-bold"><Scale className="size-6" aria-hidden />{t('plot.rules')}</h2>
            <RuleNotes result={rules} state={t.place(plot.state)} t={t} />
          </section>
          <section>
            <h2 className="text-2xl font-bold">{t('plot.about')}</h2>
            <p className="mt-1">{t(`use.${plot.landUse}`)}</p>
            {plot.description && <p className="mt-1 max-w-[60ch] whitespace-pre-line">{plot.description}</p>}
            {plot.reraNumber && <p className="mt-3 text-ink-soft">{site.name}, {t.place(plot.state)}: {t('site.rera', { number: plot.reraNumber })}</p>}
            <Link href={`/report?plot=${plot.code}`} rel="nofollow" className="mt-3 inline-flex min-h-11 items-center text-ink-soft underline decoration-line-strong underline-offset-4">{t('report.link')}</Link>
          </section>
        </div>
      </div>

      {similar.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pt-12 lg:px-8">
          <h2 className="mb-4 text-2xl font-bold">{t('plot.similar')}</h2>
          <ul className={cardGrid}>{similar.map((s) => <PlotCard key={s.id} plot={s} t={t} />)}</ul>
        </section>
      )}
    </div>
  )
}
