import type { Metadata } from 'next'
import { ArrowRight, FileCheck2, MessageCircle, Phone } from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { Hologram } from '@/components/art/hologram'
import { Air } from '@/components/art/scene'
import { Model } from '@/components/art/model'
import { Skyline } from '@/components/art/skyline'
import { Shot } from '@/components/platform/shots'
import { HeroFrame } from '@/components/public/hero-frame'
import { cardGrid, PlotCard, ProjectCard } from '@/components/public/plot-card'
import { RatingLine, ReviewCard } from '@/components/public/stars'
import { Offerings, WorkCard } from '@/components/public/trades'
import { QuickSearch } from '@/components/public/quick-search'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/states'
import { heroListings } from '@/lib/domain/hero'
import { GROUP_KEYS, inGroup, priceText } from '@/lib/domain/property'
import { areaPath, plotPath, tally } from '@/lib/domain/search'
import type { Translate } from '@/lib/i18n'
import { getT } from '@/lib/server/lang'
import { chosenCity, livePlots, siteInfo, type SiteTrade } from '@/lib/server/public'
import { getSite } from '@/lib/server/site'
import { headline, homeTitle, jsonLd, origin, pageMeta, whatsappLink } from '@/lib/server/website'
import { cn } from '@/lib/utils'

type Props = { params: Promise<{ site: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [t, site] = [await getT(), await getSite((await params).site)]
  const info = await siteInfo(site.tenantId)
  const city = info.cities[0] ?? null
  return pageMeta(site, { title: homeTitle(site, t, city, info.trades[0]), absolute: true, path: '/', description: info.about.slice(0, 155) || t(site.sells ? 'site.description' : 'pages.servicesText', { tenant: site.name }) })
}

/** In the place of the search, for a business without property. */
function ServiceStart({ t, trades, phone }: { t: Translate; trades: SiteTrade[]; phone: string | null }) {
  return (
    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
      {trades.length > 0 && <ul className="flex flex-wrap gap-2">{trades.map((x) => <li key={x.id}><Link href={`/services#${x.slug}`} className="press inline-flex min-h-11 items-center rounded-full border-2 border-line bg-surface px-4 font-semibold">{t.place(x)}</Link></li>)}</ul>}
      <div className="flex flex-col gap-3 sm:flex-row lg:shrink-0">
        {trades.length > 0 && <Button asChild size="lg"><Link href="/services#ask">{t('trades.askTitle')}</Link></Button>}
        {phone && <Button asChild size="lg" variant={trades.length > 0 ? 'secondary' : 'primary'}><a href={`tel:${phone}`}><Phone />{phone}</a></Button>}
      </div>
    </div>
  )
}

export default async function Home({ params }: Props) {
  const t = await getT()
  const site = await getSite((await params).site)
  const [info, plots] = await Promise.all([siteInfo(site.tenantId), site.sells ? livePlots(site.tenantId) : []])
  const city = await chosenCity(info)
  const here = city ? plots.filter((p) => p.city.id === city.id) : plots
  const areas = (city?.areas ?? []).map((a) => ({ ...a, count: here.filter((p) => p.area.id === a.id).length })).filter((a) => a.count > 0)
  const base = await origin(site)
  const [projects, single] = [here.filter((p) => p.type === 'project'), here.filter((p) => p.type !== 'project')]
  // Projects have their own strip. When they are all there is, they fill the list as well.
  const fresh = single.length > 0 ? single : here
  const models = heroListings(info.heroModel, info.heroPlots, here).map((p) => ({ ...p, key: p.id, title: p.name ?? priceText(p, t), detail: t(`type.${p.type}`), href: plotPath(p) }))
  const wide = 'mx-auto max-w-7xl px-4 lg:px-8'
  const heading = (title: string, link?: ReactNode) => <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-1 lg:mb-9"><h2 className="text-4xl leading-[1.05] font-extrabold lg:text-5xl">{title}</h2>{link}</div>
  const more = (href: string, label: string) => <Link href={href} className="inline-flex min-h-11 items-center gap-1.5 text-lg font-semibold text-accent-text">{label}<ArrowRight className="size-5" aria-hidden /></Link>
  // A developer's own projects are what people come for, so they stand first.
  const projectStrip = projects.length > 0 && (
    <section className="overflow-hidden">
      <div className={wide}>{heading(t('home.projects'), projects.length > 1 && more('/plots?type=projects', t('home.seeAll', { n: projects.length })))}</div>
      <ul className="strip gap-4 scroll-px-4 px-4 pt-2 lg:scroll-px-[max(2rem,calc((100vw-80rem)/2+2rem))] pb-6 lg:gap-6 lg:px-[max(2rem,calc((100vw-80rem)/2+2rem))]" tabIndex={0} aria-label={t('home.projects')}>{projects.slice(0, 8).map((p) => <ProjectCard key={p.id} plot={p} t={t} />)}</ul>
    </section>
  )
  const services = (
    <>
      {info.pages.includes('services') && info.trades.slice(0, 4).map((x) => <section key={x.id} className={wide}>{heading(t.place(x), more(`/services#${x.slug}`, t('trades.ask')))}<Offerings trade={{ ...x, offerings: x.offerings.slice(0, 3) }} t={t} /></section>)}
      {!site.sells && info.trades.length === 0 && <section className={wide}><EmptyState title={t('trades.soon')} help={t('trades.soonHelp')} /></section>}
      {info.works.length > 0 && info.pages.includes('works') && <section className={wide}>{heading(t('pages.works'), info.works.length > 3 && more('/works', t('trades.seeWorks')))}<ul className={cardGrid}>{info.works.slice(0, 3).map((w) => <WorkCard key={w.id} work={w} t={t} />)}</ul></section>}
    </>
  )
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd({ '@type': site.sells ? 'RealEstateAgent' : 'HomeAndConstructionBusiness', name: site.name, url: base, telephone: site.contactPhone ?? undefined, email: info.email ?? undefined, address: info.address || undefined, areaServed: info.cities.map((c) => c.name_en) })} />
      <HeroFrame count={info.slides} version={info.assetVersion} title={headline(site, t, city, info.trades[0])} text={site.sells ? t('home.promise') : t('pages.servicesText', { tenant: site.name })} model={{ kind: !site.sells && info.heroModel !== 'off' ? 'plain' : info.heroModel, items: models.map(({ key, type, title, detail, href, code, frontM, depthM, sqm }) => ({ key, type, title, detail, href, code, frontM, depthM, sqm })), label: t('city.label'), hint: site.sells ? t('city.hint') : t('market.cityHint'), pause: t('city.pause'), play: t('city.play') }}>
        {!site.sells ? <ServiceStart t={t} trades={info.trades} phone={site.contactPhone} /> : city && here.length > 0
          ? <QuickSearch city={city.slug} groups={GROUP_KEYS.filter((g) => here.some((p) => inGroup(p, g)))} areas={areas.map((a) => ({ slug: a.slug, name: t.place(a) }))} rows={tally(here)} />
          : site.contactPhone && <Button asChild size="lg" block><a href={`tel:${site.contactPhone}`}><Phone />{t('home.call')}: {site.contactPhone}</a></Button>}
      </HeroFrame>

      <div className="space-y-16 pt-12 lg:space-y-20 lg:pt-16">
        {site.sells === 'developer' && projectStrip}
        {!site.sells && services}
        {site.sells && <section className={wide}>
          {heading(t('home.newest'), here.length > 0 && more(city ? `/${city.slug}` : '/plots', t('home.seeAll', { n: here.length })))}
          {fresh.length === 0 ? <EmptyState title={t('home.soon')} help={t('find.noneYetHelp')} action={site.contactPhone && <Button asChild size="lg"><a href={whatsappLink(site.contactPhone)} target="_blank" rel="noreferrer"><MessageCircle />WhatsApp</a></Button>} /> : <ul className={cn(cardGrid, 'reveal')}>{fresh.slice(0, 6).map((p, i) => <PlotCard key={p.id} plot={p} t={t} eager={i === 0} />)}</ul>}
        </section>}

        {site.sells === 'dealer' && projectStrip}
        {site.sells && services}

        {city && areas.length > 1 && (
          <section className={wide}>
            {heading(t('home.areas'))}
            <ul className="reveal grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
              {areas.map((a) => (
                <li key={a.id}>
                  <Link href={areaPath(city, a)} className="card lift group block h-full overflow-hidden rounded-xl">
                    <Air as="div" part="head" className="sky relative h-28 overflow-hidden lg:h-36"><Skyline name={a.slug} className="zoom absolute inset-0 size-full" /></Air>
                    <span className="flex items-center justify-between gap-4 p-5"><span><span className="wide block text-2xl leading-tight font-bold">{t.place(a)}</span><span className="tnum mt-0.5 block text-ink-soft">{t('find.found', { n: a.count })}</span></span><ArrowRight className="size-6 shrink-0 text-accent-text transition-transform group-hover:translate-x-1" aria-hidden /></span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="tint py-14 lg:py-20">
          <div className={wide}>
            <h2 className="max-w-[16ch] text-4xl leading-[1.05] font-extrabold lg:text-6xl">{t(site.sells ? 'home.how' : 'trades.how')}</h2>
            <ol className="mt-8 grid gap-4 lg:mt-12 lg:grid-cols-3 lg:gap-6">
              {(site.sells ? (['home.step1', 'home.step2', 'home.step3'] as const) : (['trades.step1', 'trades.step2', 'trades.step3'] as const)).map((key, i) => (
                <li key={key} className="card lift overflow-hidden rounded-xl text-ink"><div className="tint grid h-56 place-items-center overflow-hidden lg:h-72"><Shot of={(site.sells ? (['site', 'visit', 'papers'] as const) : (['site', 'quote', 'review'] as const))[i]!} className="w-full" /></div><div className="flex items-start gap-4 p-5 lg:p-7"><span aria-hidden className="tnum wide grid size-12 shrink-0 place-items-center rounded-full bg-accent text-2xl font-bold text-on-accent">{i + 1}</span><p className="text-xl leading-snug font-medium">{t(key)}</p></div></li>
              ))}
            </ol>
          </div>
        </section>

        {site.sells && <section className={cn(wide, 'grid items-center gap-8 lg:grid-cols-2 lg:gap-20')}>
          <div>
            <h2 className="text-4xl leading-[1.05] font-extrabold lg:text-5xl">{t('home.papersTitle')}</h2>
            <p className="mt-4 max-w-[52ch] text-lg text-ink-soft lg:text-xl">{t('home.papersText')}</p>
          </div>
          <ul className="reveal card rounded-xl p-2 shadow-lift">
            {(['plot.check.layout', 'plot.check.building', 'plot.check.title'] as const).map((key) => <li key={key} className="flex items-center gap-4 border-line p-4 text-lg leading-snug font-semibold not-last:border-b lg:p-5"><span className="grid size-11 shrink-0 place-items-center rounded-full bg-success-soft text-success"><FileCheck2 aria-hidden /></span>{t(key)}</li>)}
          </ul>
        </section>}

        {info.services.length > 0 && info.pages.includes('property-care') && (
          <section className={cn(wide, 'grid items-center gap-8 lg:grid-cols-[1.6fr_1fr] lg:gap-20')}>
            <div className="stage relative order-last h-56 overflow-hidden rounded-xl lg:order-first lg:h-80"><Hologram type="villa" code={site.name} className="absolute inset-0 size-full" /></div>
            <div>
              <h2 className="text-4xl leading-[1.05] font-extrabold lg:text-5xl">{t('home.careTitle')}</h2>
              <p className="mt-4 max-w-[52ch] text-lg text-ink-soft lg:text-xl">{t('pages.careText', { tenant: site.name })}</p>
              <Button asChild size="lg" className="mt-6"><Link href="/property-care">{t('home.careLink')}<ArrowRight aria-hidden /></Link></Button>
            </div>
          </section>
        )}

        {info.reviews.length > 0 && (
          <section className={wide}>
            {heading(t('review.title'), more('/testimonials', t('review.all')))}
            <RatingLine rating={info.rating} t={t} className="-mt-3 mb-6 text-lg" />
            <ul className={cardGrid}>{info.reviews.filter((r) => r.body).concat(info.reviews.filter((r) => !r.body)).slice(0, 3).map((r) => <li key={r.id}><ReviewCard review={r} t={t} tenant={site.name} /></li>)}</ul>
          </section>
        )}

        {info.about && <section className={cn(wide, 'lg:grid lg:grid-cols-[1fr_1.6fr] lg:gap-16')}><h2 className="text-4xl leading-[1.05] font-extrabold">{t('site.about', { tenant: site.name })}</h2><p className="mt-4 max-w-[62ch] text-lg whitespace-pre-line lg:mt-0 lg:text-xl">{info.about}</p></section>}

        {(site.contactPhone || info.whatsapp) && (
          <section className={wide}>
            <div className="survey flex flex-col gap-7 rounded-xl bg-accent px-6 py-12 text-on-accent lg:flex-row lg:items-center lg:gap-10 lg:px-14 lg:py-16">
              <Model name={site.sells ? 'house' : 'room'} night className="float -my-8 h-52 w-auto shrink-0 self-center drop-shadow-2xl lg:order-last lg:-my-20 lg:-mr-8 lg:h-80" />
              <div className="flex-1"><h2 className="max-w-[18ch] text-4xl leading-[1.05] font-extrabold lg:text-5xl">{t(site.sells ? 'home.askTitle' : 'trades.askTitle')}</h2><p className="mt-3 max-w-[44ch] text-lg">{t(site.sells ? 'home.askText' : 'trades.askText', { tenant: site.name })}</p></div>
              <div className="flex shrink-0 flex-col gap-3 sm:flex-row">
                {site.contactPhone && <Button asChild size="lg" variant="inverse"><a href={`tel:${site.contactPhone}`}><Phone />{site.contactPhone}</a></Button>}
                {info.whatsapp && <Button asChild size="lg" variant="inverse"><a href={whatsappLink(info.whatsapp)} rel="noreferrer"><MessageCircle />WhatsApp</a></Button>}
              </div>
            </div>
          </section>
        )}
      </div>
    </>
  )
}
