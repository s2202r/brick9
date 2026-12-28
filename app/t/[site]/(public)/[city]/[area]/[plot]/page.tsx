import type { Metadata } from 'next'
import { ArrowLeft, FileCheck2, MapPin, MessageCircle, Phone, Scale } from 'lucide-react'
import Link from 'next/link'
import { notFound, permanentRedirect } from 'next/navigation'
import { cache } from 'react'
import { cardGrid, PlotCard, trayPlot, typesText } from '@/components/public/plot-card'
import { specsOf } from '@/components/public/specs'
import { PlotVideos } from '@/components/public/plot-videos'
import { RuleNotes } from '@/components/public/rules'
import { PlotActions } from '@/components/public/tray'
import { Button } from '@/components/ui/button'
import { Hologram } from '@/components/art/hologram'
import { Chip } from '@/components/ui/chip'
import { priceText, stageTone, traits, whatText } from '@/lib/domain/property'
import { applicableRules } from '@/lib/domain/rules'
import { areaPath, codeFromSlug, feet, plotPath, similarPlots } from '@/lib/domain/search'
import { showDate } from '@/lib/domain/time'
import { papersFor } from '@/lib/domain/types'
import type { Translate } from '@/lib/i18n'
import { getT } from '@/lib/server/lang'
import { landSqm } from '@/lib/server/booking'
import { livePlot, livePlots, siteInfo, type PlotDetail } from '@/lib/server/public'
import { getSite } from '@/lib/server/site'
import { jsonLd, origin, pageMeta, whatsappLink } from '@/lib/server/website'
import { cn } from '@/lib/utils'

type Props = { params: Promise<{ site: string; city: string; area: string; plot: string }> }

const find = cache(async (segment: string, slug: string) => {
  const site = await getSite(segment)
  const code = codeFromSlug(slug)
  const plot = code && (await livePlot(site.tenantId, code))
  if (!plot) notFound()
  return { site, plot }
})
const priceOf = priceText
const titleOf = (p: PlotDetail, t: Translate) => t(p.forRent ? 'site.rentTitle' : 'site.propertyTitle', { what: whatText(p, t), place: `${t.place(p.area)}, ${t.place(p.city)}` })
const PAPER_WORDS = { layout_approval: 'plot.check.layout', building_approval: 'plot.check.building', title: 'plot.check.title' } as const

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
  const is = traits(plot.type)
  const specs = specsOf(plot, t)
  const units = is.project ? all.filter((u) => u.project?.id === plot.id) : []
  const home = plot.project && all.find((u) => u.id === plot.project!.id)
  const rules = applicableRules(plot.rules, { locationIds: plot.rules.map((r) => r.locationId), stateId: plot.state.id, buyerStateId: null, landUse: plot.landUse, insideMunicipal: plot.insideMunicipal, sqm: landSqm(plot), today: plot.today })
  const listedCity = info.cities.some((c) => c.id === plot.city.id)
  const ask = t('site.askAbout', { code: plot.name ? `${plot.name} ${plot.code.toUpperCase()}` : plot.code.toUpperCase(), tenant: site.name })

  return (
    <div className="pb-40 lg:pb-0">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd({
        '@type': 'Product', name: titleOf(plot, t), sku: plot.code.toUpperCase(), description: plot.description || undefined, image: plot.photos.length > 0 ? plot.photos.map((id) => `${base}/media/${id}/1600`) : `${base}/og/${plot.code}`,
        offers: plot.pricePaise === null ? undefined : { '@type': 'Offer', price: (plot.pricePaise / 100).toFixed(0), priceCurrency: 'INR', ...(plot.forRent && { businessFunction: 'http://purl.org/goodrelations/v1#LeaseOut', priceSpecification: { '@type': 'UnitPriceSpecification', price: (plot.pricePaise / 100).toFixed(0), priceCurrency: 'INR', unitCode: 'MON' } }), availability: 'https://schema.org/InStock', url: base + path, seller: { '@type': 'RealEstateAgent', name: site.name } },
      })} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd({ '@type': 'BreadcrumbList', itemListElement: [[t.place(plot.city), `/${plot.city.slug}`], [t.place(plot.area), areaPath(plot.city, plot.area)], [titleOf(plot, t), path]].map(([name, to], i) => ({ '@type': 'ListItem', position: i + 1, name, item: base + to })) })} />
      <div className="mx-auto max-w-7xl px-4 lg:px-8 lg:pt-4"><Link href={listedCity ? `/${plot.city.slug}` : '/plots'} className="inline-flex min-h-12 items-center gap-1.5 font-medium text-accent-text"><ArrowLeft className="size-5" aria-hidden />{t('site.backToPlots')}</Link></div>

      {plot.photos.length > 0 && (
        <div className="mx-auto max-w-7xl lg:px-8">
          <ul className={cn('strip gap-2 scroll-px-4 px-4 lg:grid lg:overflow-hidden lg:rounded-xl lg:px-0', plot.photos.length === 1 ? '' : plot.photos.length < 5 ? 'lg:grid-cols-2' : 'lg:h-[34rem] lg:grid-cols-4 lg:grid-rows-2')} aria-label={t('site.photos')} tabIndex={0}>
            {plot.photos.map((id, i) => (
              <li key={id} className={cn('relative shrink-0 snap-center overflow-hidden rounded-lg lg:w-auto lg:rounded-none', plot.photos.length > 1 ? 'w-[90%]' : 'w-full', plot.photos.length === 1 && 'lg:h-[34rem]', plot.photos.length >= 5 && (i === 0 ? 'lg:col-span-2 lg:row-span-2' : i > 4 && 'lg:hidden'))}>
                <a href={`/media/${id}/1600`} className="block size-full" aria-label={t('site.photoOpen', { n: i + 1 })}>
                  <img src={`/media/${id}/960`} srcSet={`/media/${id}/480 480w, /media/${id}/960 960w, /media/${id}/1600 1600w`} sizes={i === 0 ? '(min-width: 1024px) 50vw, 92vw' : '(min-width: 1024px) 25vw, 92vw'} alt={t('site.photoAlt', { n: i + 1, place: t.place(plot.area) })} fetchPriority={i === 0 ? 'high' : undefined} loading={i === 0 ? 'eager' : 'lazy'} className="aspect-[4/3] size-full object-cover transition-transform duration-500 lg:hover:scale-[1.03]" />
                </a>
              </li>
            ))}
          </ul>
          {plot.photos.length > 5 && <ul className="mt-2 hidden gap-2 lg:flex">{plot.photos.slice(5).map((id, i) => <li key={id} className="w-28 overflow-hidden rounded-md"><a href={`/media/${id}/1600`} aria-label={t('site.photoOpen', { n: i + 6 })}><img src={`/media/${id}/480`} alt="" loading="lazy" className="aspect-[4/3] size-full object-cover" /></a></li>)}</ul>}
        </div>
      )}

      <div className="mx-auto max-w-7xl pt-1 max-lg:flex max-lg:flex-col lg:grid lg:grid-cols-[minmax(0,1.6fr)_minmax(21rem,1fr)] lg:gap-x-14 lg:px-8 lg:pt-8">
        {(is.byRate || plot.photos.length === 0) && (
          <figure className={plot.photos.length > 0 ? 'max-lg:order-1 max-lg:mt-8' : undefined}>
            <Hologram {...plot} labels={drawn ? { front: ft(plot.frontM!), depth: ft(plot.depthM!), road: plot.roadM && t('plot.road', { n: feet(plot.roadM) }) } : null} className="aspect-[4/3] w-full border-line lg:rounded-xl lg:border"
              alt={is.byRate && drawn ? (plot.roadM === null ? t('plot.sceneAltNoRoad', { front: feet(plot.frontM!), depth: feet(plot.depthM!) }) : t('plot.sceneAlt', { front: feet(plot.frontM!), depth: feet(plot.depthM!), road: feet(plot.roadM) })) : t(`type.${plot.type}`)} />
            <figcaption className="px-4 pt-2 text-base text-ink-soft lg:px-0">{t(!is.byRate ? 'plot.artNote' : drawn ? 'plot.sceneNote' : 'plot.planNote')}</figcaption>
          </figure>
        )}

        <div className="px-4 pt-6 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:px-0 lg:pt-0">
          <div className="lg:card lg:lit lg:sticky lg:top-28 lg:rounded-xl lg:p-7">
            <p className="flex flex-wrap items-center gap-2"><Chip tone="accent" className="font-semibold">{t(`type.${plot.type}`)}</Chip>{plot.forRent && <Chip tone="accent" className="font-semibold">{t('offer.rent')}</Chip>}{plot.stage && <Chip tone={stageTone(plot.stage)} className="font-semibold">{t(`stage.${plot.stage}`)}</Chip>}<span className="font-medium text-ink-soft">{plot.code.toUpperCase()}</span></p>
            <h1 className="mt-3 leading-[1.05] font-extrabold">{is.project ? <span className="block text-4xl lg:text-5xl">{plot.name}<span className="sr-only">, </span></span> : <span className="sr-only">{titleOf(plot, t)}, </span>}<span className={cn('tnum block', is.project ? 'mt-3 text-2xl lg:text-3xl' : 'text-[2rem] lg:text-6xl')}>{priceOf(plot, t)}</span></h1>
            {!is.project && <p className="tnum mt-2 text-xl font-semibold">{whatText(plot, t)}</p>}
            {plot.unitTypes.length > 0 && <p className="mt-2 text-lg font-semibold">{typesText(plot, t)}</p>}
            {plot.developer && <p className="mt-1 text-ink-soft">{t('spec.developer')}: {plot.developer}</p>}
            <p className="mt-2 flex items-start gap-1.5 text-lg text-ink-soft"><MapPin className="mt-1 size-5 shrink-0 text-accent-text" aria-hidden />{t.place(plot.area)}, {t.place(plot.city)}</p>
            {plot.project && (home ? <Link href={plotPath(home)} className="mt-1 inline-flex min-h-11 items-center font-semibold text-accent-text underline underline-offset-4">{t('plot.inProject', { name: plot.project.name })}</Link> : <p className="mt-1">{t('plot.inProject', { name: plot.project.name })}</p>)}
            <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface px-4 pt-3 pb-safe shadow-lift lg:static lg:mt-6 lg:border-0 lg:p-0 lg:shadow-none"><PlotActions plot={trayPlot(plot)} /></div>
            <div className="mt-4 flex flex-wrap gap-3">
              {site.contactPhone && <Button asChild variant="secondary" className="flex-1"><a href={`tel:${site.contactPhone}`}><Phone />{t('home.call')}</a></Button>}
              {info.whatsapp && <Button asChild variant="secondary" className="flex-1"><a href={`${whatsappLink(info.whatsapp)}?text=${encodeURIComponent(ask)}`} rel="noreferrer"><MessageCircle />WhatsApp</a></Button>}
            </div>
          </div>
        </div>

        <div className="min-w-0 space-y-12 px-4 pt-9 max-lg:order-2 lg:col-start-1 lg:px-0 lg:pt-10">
          <dl className="tnum grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:gap-4">
            {specs.map(([Icon, k, v]) => <div key={k} className="rounded-lg border border-line bg-surface p-4"><Icon className="mb-2 size-6 text-accent-text" aria-hidden /><dt className="text-base text-ink-soft">{k}</dt><dd className="text-lg leading-snug font-bold">{v}</dd></div>)}
          </dl>
          {is.project && (
            <section>
              <h2 className="text-3xl font-extrabold">{t('project.units')}</h2>
              {units.length === 0 ? <p className="mt-2 text-lg text-ink-soft">{t('project.noUnits')}</p> : <ul className="mt-4 grid gap-5 sm:grid-cols-2">{units.map((u) => <PlotCard key={u.id} plot={u} t={t} />)}</ul>}
            </section>
          )}
          {plot.videos.length > 0 && (
            <section>
              <h2 className="text-3xl font-extrabold">{t('plot.videos')}</h2>
              <PlotVideos videos={plot.videos} poster={plot.photos[0] ? `/media/${plot.photos[0]}/480` : null} />
            </section>
          )}
          <section>
            <h2 className="flex items-center gap-2 text-3xl font-extrabold"><FileCheck2 className={cn('size-6', plot.checkedOn ? 'text-success' : 'text-ink-soft')} aria-hidden />{t('plot.papers')}</h2>
            {plot.checkedOn && <p className="mt-1 font-semibold text-success">{t('plot.papersChecked', { tenant: site.name, date: showDate(plot.checkedOn, t.lang) })}</p>}
            {plot.checkedOn && <ul className="mt-2 list-disc space-y-1 pl-5 marker:text-line-strong">{papersFor(plot.type, plot.forRent).filter((k) => plot.papers.includes(k)).map((k) => <li key={k}>{t(PAPER_WORDS[k])}</li>)}</ul>}
            {papersFor(plot.type, plot.forRent).some((k) => !plot.papers.includes(k)) && <p className="mt-2 rounded-md bg-warning-soft px-4 py-3 font-medium text-warning">{t(plot.forRent ? 'plot.papersNotRent' : 'plot.papersNot', { tenant: site.name, papers: papersFor(plot.type, plot.forRent).filter((k) => !plot.papers.includes(k)).map((k) => t(`paper.${k}`)).join(', ') })}</p>}
            {plot.reraProject && <p className="mt-2">{t('site.projectRera', { number: plot.reraProject })}</p>}
            <p className="mt-2 text-ink-soft">{t(plot.forRent ? 'plot.check.adviceRent' : 'plot.check.advice')}</p>
          </section>
          {!plot.forRent && <section>
            <h2 className="flex items-center gap-2 text-3xl font-extrabold"><Scale className="size-6" aria-hidden />{t('plot.rules')}</h2>
            <RuleNotes result={rules} state={t.place(plot.state)} t={t} />
          </section>}
          <section>
            <h2 className="text-3xl font-extrabold">{t('plot.about')}</h2>
            <p className="mt-1">{t(`use.${plot.landUse}`)}</p>
            {plot.description && <p className="mt-1 max-w-[60ch] whitespace-pre-line">{plot.description}</p>}
            {plot.reraNumber && <p className="mt-3 text-ink-soft">{site.name}, {t.place(plot.state)}: {t('site.rera', { number: plot.reraNumber })}</p>}
            <Link href={`/report?plot=${plot.code}`} rel="nofollow" className="mt-3 inline-flex min-h-11 items-center text-ink-soft underline decoration-line-strong underline-offset-4">{t('report.link')}</Link>
          </section>
        </div>
      </div>

      {similar.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-16 lg:px-8 lg:pt-24">
          <h2 className="mb-4 text-3xl font-extrabold">{t('plot.similar')}</h2>
          <ul className={cardGrid}>{similar.map((s) => <PlotCard key={s.id} plot={s} t={t} />)}</ul>
        </section>
      )}
    </div>
  )
}
