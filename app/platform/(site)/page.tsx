import type { Metadata } from 'next'
import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import { DealerSearch } from '@/components/platform/dealers'
import { StartLink } from '@/components/platform/start-link'
import { TrySite } from '@/components/platform/try-site'
import { PriceCard } from '@/components/platform/price'
import { Shot } from '@/components/platform/shots'
import { Model } from '@/components/art/model'
import { Story } from '@/components/platform/story'
import { Skyline } from '@/components/art/skyline'
import { Air } from '@/components/art/scene'
import { Hologram } from '@/components/art/hologram'
import { HeroFrame } from '@/components/public/hero-frame'
import { Button } from '@/components/ui/button'
import { BUSINESS_KINDS, proPath } from '@/lib/domain/trades'
import { LANGUAGES } from '@/lib/i18n'
import { dealerPattern } from '@/lib/server/dealer-address'
import { platformName } from '@/lib/server/platform'
import { getT } from '@/lib/server/lang'
import { platformLook, platformTerms, professionalDirectory } from '@/lib/server/public'
import { cn } from '@/lib/utils'

export const generateMetadata = async (): Promise<Metadata> => { const t = await getT(); return { title: { absolute: `${await platformName()}: ${t('market.headline')}` }, description: t('market.promise') } }

/** The picture above each kind of business. */
const KIND_MODEL = { dealer: 'villa', developer: 'project', service: 'room' } as const
const parts = ['site', 'quote', 'papers', 'lead', 'visit', 'money', 'review'] as const

export default async function Marketing() {
  const [t, terms, look, pros] = await Promise.all([getT(), platformTerms(), platformLook(), professionalDirectory(null)])
  return (
    <>
      <HeroFrame count={look.slides.length} version={look.version} title={t('market.find')} text={t('market.findText')} model={{ kind: 'town', label: t('city.label'), hint: t('market.cityHint'), pause: t('city.pause'), play: t('city.play'), items: (['project', 'villa', 'shop', 'plot', 'apartment', 'warehouse'] as const).map((x) => ({ key: x, type: x, title: t(`type.${x}`), code: x, frontM: null, depthM: null, sqm: 100 })) }}>
        <DealerSearch t={t} />
        <p className="mt-2 flex flex-wrap items-center gap-x-6 text-accent-text">
          <Link href="/dealers" className="inline-flex min-h-11 items-center font-medium underline underline-offset-4">{t('dealers.all')}</Link>
          <Link href="/professionals" className="inline-flex min-h-11 items-center font-medium underline underline-offset-4">{t('pros.title')}</Link>
          <Link href="#business" className="inline-flex min-h-11 items-center font-medium underline underline-offset-4">{t('market.forBusiness')}</Link>
        </p>
      </HeroFrame>

      <Story t={t} />

      <section className="tint relative isolate overflow-hidden"><div className="mx-auto max-w-7xl px-4 pt-14 lg:px-8 lg:pt-20 lg:pr-[30rem] xl:pr-[34rem]">
        <Model name="room" className="float absolute right-[max(0rem,calc((100vw-84rem)/2))] bottom-0 -z-10 h-[22rem] w-auto max-lg:hidden xl:h-[26rem]" />
        <h2 className="max-w-[22ch] text-4xl leading-[1.05] font-extrabold lg:text-6xl">{t('pros.bandTitle')}</h2>
        <p className="mt-3 max-w-[56ch] text-lg text-ink-soft lg:text-xl">{t('pros.help')}</p>
        <ul className="mt-7 flex flex-wrap gap-2.5 max-sm:-mx-4 max-sm:grid max-sm:grid-flow-col max-sm:grid-rows-3 max-sm:justify-start max-sm:overflow-x-auto max-sm:px-4 max-sm:pb-3 max-sm:[scrollbar-width:none]">{pros!.trades.map((x) => <li key={x.slug}><Link href={proPath(x.slug, [])} className="press inline-flex min-h-12 items-center gap-2 rounded-full border border-line whitespace-nowrap bg-surface px-5 text-lg font-medium shadow-soft transition-colors hover:border-accent hover:text-accent-text">{t.place(x)}{x.n > 0 && <span className="tnum text-ink-soft">{x.n}</span>}</Link></li>)}</ul>
        <p className="mt-5 text-ink-soft">{t('pros.join')} <StartLink kind="service" className="inline-flex min-h-11 items-center font-medium text-accent-text underline underline-offset-4">{t('market.start')}</StartLink></p>
      </div></section>

      <section className="mx-auto max-w-7xl px-4 pt-14 lg:px-8 lg:pt-20">
        <div className="card grid overflow-hidden rounded-xl lg:grid-cols-[1.35fr_1fr]">
          <div className="flex flex-col items-start justify-center p-6 lg:p-12"><h2 className="text-3xl leading-[1.05] font-extrabold lg:text-4xl">{t('market.ownerTitle')}</h2><p className="mt-3 mb-6 max-w-[56ch] text-lg text-ink-soft">{t('market.ownerText')}</p>
            <Button asChild size="lg" className="max-sm:w-full"><Link href="/dealers">{t('dealers.find')}<ArrowRight aria-hidden /></Link></Button></div>
          <div className="stage relative order-first h-52 overflow-hidden lg:order-none lg:h-auto lg:min-h-80"><Hologram type="farmhouse" code="own" className="absolute inset-0 size-full" /></div>
        </div>
      </section>

      <section id="business" className="mx-auto max-w-7xl scroll-mt-16 px-4 pt-14 lg:px-8 lg:pt-24">
        <h2 className="max-w-[22ch] text-4xl leading-[1.05] font-extrabold lg:text-6xl">{t('try.title')}</h2>
        <p className="mt-3 mb-8 max-w-[56ch] text-lg text-ink-soft lg:mb-12 lg:text-xl">{t('try.text')}</p>
        <TrySite address={await dealerPattern()} kinds={BUSINESS_KINDS.map((k) => ({ key: k, label: t(`signup.kind.${k}`) }))} trades={pros!.trades.slice(0, 3).map((x) => t.place(x))} words={{ kind: t('signup.kind'), name: t('signup.business'), city: t('try.city'), colour: t('signup.colour'), start: t('try.start'), yours: t('try.yours'), sample: t('try.sample'), headline: t('home.headline'), headlineWork: t('trades.headline'), find: t('find.go'), ask: t('trades.ask'), site: t('try.site'), app: t('try.app'), today: t('nav.today'), leads: t('nav.leads'), visits: t('nav.visits'), deals: t('nav.deals'), commission: t('commission.title'), reports: t('nav.reports'), plots: t('nav.plots'), projects: t('home.projects'), enquiries: t('nav.enquiries'), quotes: t('nav.quotes'), services: t('nav.services'), reviews: t('nav.reviews'), care: t('nav.care'), team: t('nav.team') }} />
      </section>

      <section className="mx-auto max-w-7xl px-4 pt-14 lg:px-8 lg:pt-20">
        <div className="survey flex flex-col gap-7 rounded-xl bg-accent px-6 py-10 text-on-accent lg:flex-row lg:items-center lg:gap-10 lg:px-14 lg:py-14">
          <Model name="shop" night className="float -my-6 h-52 w-auto shrink-0 self-center drop-shadow-2xl lg:order-last lg:-my-16 lg:-mr-10 lg:h-96" />
          <div className="flex-1"><h2 className="max-w-[20ch] text-4xl leading-[1.05] font-extrabold lg:text-5xl">{t('market.headline')}</h2><p className="mt-3 max-w-[52ch] text-lg">{t('market.promise')}</p><p className="mt-3 max-w-[52ch] text-lg">{t('market.promiseMore')}</p></div>
          <div className="flex shrink-0 flex-col gap-3">
            {terms.freeCredits > 0 && <p className="text-xl leading-snug font-bold">{t('market.free', { n: terms.freeCredits })}</p>}
            <Button asChild size="lg" variant="inverse"><Link href="/signup">{t('market.start')}<ArrowRight aria-hidden /></Link></Button>
            <Link href="/pricing" className="inline-flex min-h-11 items-center justify-center font-semibold underline underline-offset-4">{t('market.seePrice')}</Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pt-14 lg:px-8 lg:pt-24">
        <h2 className="max-w-[22ch] text-4xl leading-[1.05] font-extrabold lg:text-6xl">{t('market.forTitle')}</h2>
        <ul className="mt-8 grid gap-4 lg:mt-12 lg:grid-cols-3 lg:gap-6">
          {BUSINESS_KINDS.map((k) => (
            <li key={k} className="card lift reveal flex flex-col overflow-hidden rounded-xl">
              <div className="stage relative h-60 overflow-hidden lg:h-72"><div className="zoom absolute inset-0"><Model name={KIND_MODEL[k]} className="size-full" /></div></div>
              <div className="flex flex-1 flex-col p-6 lg:p-8">
              <h3 className="text-2xl leading-tight font-extrabold">{t(`signup.kind.${k}`)}</h3>
              <p className="mt-3 mb-5 text-lg text-ink-soft">{t(`market.for.${k}`)}</p>
              <StartLink kind={k} className="mt-auto inline-flex min-h-11 items-center gap-1.5 self-start text-lg font-semibold text-accent-text">{t('market.start')}<span className="sr-only">: {t(`signup.kind.${k}`)}</span><ArrowRight className="size-5" aria-hidden /></StartLink>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="overflow-hidden pt-16 lg:pt-28">
        <h2 className="mx-auto max-w-7xl px-4 text-4xl leading-[1.05] font-extrabold lg:px-8 lg:text-6xl"><span className="block max-w-[18ch]">{t('market.kindsTitle')}</span></h2>
        <ul className="strip mt-7 gap-4 scroll-px-4 px-4 lg:scroll-px-[max(2rem,calc((100vw-80rem)/2+2rem))] pt-2 pb-6 lg:mt-12 lg:gap-6 lg:px-[max(2rem,calc((100vw-80rem)/2+2rem))]" tabIndex={0} aria-label={t('market.kindsTitle')}>
          {(['project', 'villa', 'apartment', 'plot', 'house', 'shop', 'warehouse', 'floor', 'office', 'farmhouse'] as const).map((x, i) => (
            <li key={x} className="lift relative aspect-[4/5] w-[70%] shrink-0 snap-start overflow-hidden rounded-xl border border-line bg-night sm:w-72 lg:w-80">
              <div className="zoom absolute inset-0"><Hologram type={x} code={String(i)} frontM={12} depthM={18} className="size-full" /></div>
              <p className="absolute inset-x-0 bottom-0 bg-linear-to-t from-night via-night/80 to-transparent px-5 pt-16 pb-5 text-2xl leading-tight font-extrabold text-on-night">{t(`type.${x}`)}</p>
            </li>
          ))}
        </ul>
      </section>

      <div className="mx-auto max-w-7xl space-y-20 px-4 pt-14 lg:space-y-28 lg:px-8 lg:pt-24">
        <section>
          <h2 className="max-w-[18ch] text-4xl leading-[1.05] font-extrabold lg:text-6xl">{t('market.whatTitle')}</h2>
          <div className="mt-8 grid gap-4 lg:mt-14 lg:grid-cols-6 lg:gap-6">
            {parts.map((p, i) => (
              <div key={p} className={cn('card reveal flex flex-col overflow-hidden rounded-xl', i < 2 || i > 4 ? 'lg:col-span-3' : 'lg:col-span-2')}>
                <div className="tint relative flex items-center overflow-hidden py-6 sm:min-h-60 lg:min-h-72"><Shot of={p} className="w-full" /></div>
                <div className="p-6 lg:p-8"><h3 className="text-2xl leading-tight font-extrabold">{t(`market.${p}`)}</h3><p className="mt-2.5 max-w-[56ch] text-lg text-ink-soft">{t(`market.${p}Help`)}</p></div>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="text-4xl leading-[1.05] font-extrabold lg:text-6xl">{t('market.howTitle')}</h2>
          <ol className="mt-8 grid gap-4 lg:mt-12 lg:grid-cols-3 lg:gap-6">
            {(['market.step1', 'market.step2', 'market.step3'] as const).map((key, i) => (
              <li key={key} className="card lift reveal overflow-hidden rounded-xl"><div className="stage relative h-48 overflow-hidden lg:h-60"><Model name={(['build-1', 'build-3', 'build-4'] as const)[i]!} className="zoom absolute inset-0 size-full scale-110" /></div><div className="flex items-start gap-4 p-5 lg:p-7"><span aria-hidden className="tnum wide grid size-12 shrink-0 place-items-center rounded-full bg-accent text-2xl font-bold text-on-accent">{i + 1}</span><p className="text-xl leading-snug font-medium">{t(key)}</p></div></li>
            ))}
          </ol>
        </section>

        <section className="lg:grid lg:grid-cols-2 lg:items-center lg:gap-16">
          <div>
            <Model name="office" className="float -ml-4 h-52 w-auto lg:h-72" />
            <h2 className="mt-2 text-4xl leading-[1.05] font-extrabold lg:text-5xl">{t('market.trustTitle')}</h2>
            <p className="mt-4 max-w-[56ch] text-lg lg:text-xl">{t('market.trust')}</p>
            <p className="mt-4 max-w-[56ch] text-lg text-ink-soft">{t('market.trust2')}</p>
          </div>
          <div className="mt-10 lg:mt-0"><PriceCard /></div>
        </section>

        <section>
          <h2 className="text-3xl font-extrabold">{t('market.asked')}</h2>
          <div className="mt-4 divide-y divide-line border-y border-line">
            {(['5', '6', '1', '2', '3', '4'] as const).map((n) => (
              <details key={n} className="group py-1">
                <summary className="flex min-h-14 cursor-pointer items-center justify-between gap-4 text-lg font-semibold">{t(`market.q${n}`)}<span aria-hidden className="text-2xl text-accent-text transition-transform group-open:rotate-45">+</span></summary>
                <p className="max-w-[62ch] pb-5 text-lg text-ink-soft">{t(`market.a${n}`)}</p>
              </details>
            ))}
          </div>
          <p className="mt-6 text-lg">{t('market.languages', { list: '' }).trim()} <span className="own-letters">{LANGUAGES.map((l) => l.name).join(', ')}</span></p>
        </section>

        <Air part="home" className="sky lit relative isolate overflow-hidden rounded-xl border text-on-night">
          <Skyline name="last" part="home" className="absolute inset-x-0 bottom-0 -z-10 h-44 w-full overflow-visible lg:h-72" />
          <div className="grid gap-8 px-5 pt-10 pb-36 lg:grid-cols-[1fr_minmax(0,27rem)] lg:items-start lg:gap-14 lg:px-14 lg:pt-16 lg:pb-48">
            <div>
              <h2 className="max-w-[16ch] text-4xl leading-[1.05] font-extrabold lg:text-6xl">{t('market.last')}</h2>
              <p className="mt-4 max-w-[44ch] text-lg text-on-night-soft">{t('market.pricingHelp')}</p>
              {terms.freeCredits > 0 && <p className="mt-5 inline-block rounded-full bg-success-soft px-4 py-1.5 text-lg font-bold text-success">{t('market.free', { n: terms.freeCredits })}</p>}
            </div>
            <ul className="space-y-3">
              {BUSINESS_KINDS.map((k) => { return (
                <li key={k}><StartLink kind={k} className="card press group flex min-h-18 items-center gap-4 rounded-lg p-3.5 pr-5 text-ink">
                  <span className="stage relative h-16 w-20 shrink-0 overflow-hidden rounded-md"><Model name={KIND_MODEL[k]} className="absolute inset-0 size-full" /></span>
                  <span className="min-w-0 flex-1 text-lg leading-tight font-semibold">{t(`signup.kind.${k}`)}<span className="mt-0.5 block text-base font-medium text-accent-text">{t('market.start')}</span></span><ArrowRight className="size-5 shrink-0 text-accent-text transition-transform group-hover:translate-x-1" aria-hidden />
                </StartLink></li>) })}
            </ul>
          </div>
        </Air>
      </div>
    </>
  )
}
