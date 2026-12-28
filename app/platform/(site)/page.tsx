import type { Metadata } from 'next'
import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import { DealerSearch } from '@/components/platform/dealers'
import { StartLink } from '@/components/platform/start-link'
import { TrySite } from '@/components/platform/try-site'
import { PriceCard } from '@/components/platform/price'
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

const parts = ['site', 'quote', 'papers', 'lead', 'visit', 'money', 'review'] as const

export default async function Marketing() {
  const [t, terms, look, pros] = [await getT(), await platformTerms(), await platformLook(), await professionalDirectory(null)]
  const start = <Button asChild size="lg"><Link href="/signup">{t('market.start')}<ArrowRight aria-hidden /></Link></Button>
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

      <section className="mx-auto max-w-7xl px-4 pt-14 lg:px-8 lg:pt-24">
        <h2 className="max-w-[22ch] text-4xl leading-[1.05] font-extrabold lg:text-6xl">{t('pros.bandTitle')}</h2>
        <p className="mt-3 max-w-[56ch] text-lg text-ink-soft lg:text-xl">{t('pros.help')}</p>
        <ul className="mt-7 flex flex-wrap gap-2.5">{pros!.trades.map((x) => <li key={x.slug}><Link href={proPath(x.slug, [])} className="press inline-flex min-h-12 items-center gap-2 rounded-full border-2 border-line bg-surface px-5 text-lg font-semibold">{t.place(x)}{x.n > 0 && <span className="tnum text-ink-soft">{x.n}</span>}</Link></li>)}</ul>
        <p className="mt-5 text-ink-soft">{t('pros.join')} <StartLink kind="service" className="inline-flex min-h-11 items-center font-medium text-accent-text underline underline-offset-4">{t('market.start')}</StartLink></p>
      </section>

      <section className="mx-auto max-w-7xl px-4 pt-14 lg:px-8 lg:pt-20">
        <div className="card flex flex-col items-start gap-6 rounded-xl p-6 lg:flex-row lg:items-center lg:justify-between lg:p-12">
          <div><h2 className="text-3xl leading-[1.05] font-extrabold lg:text-4xl">{t('market.ownerTitle')}</h2><p className="mt-3 max-w-[60ch] text-lg text-ink-soft">{t('market.ownerText')}</p></div>
          <Button asChild size="lg" variant="secondary" className="shrink-0 max-sm:w-full"><Link href="/dealers">{t('dealers.find')}<ArrowRight aria-hidden /></Link></Button>
        </div>
      </section>

      <section id="business" className="mx-auto max-w-7xl scroll-mt-16 px-4 pt-14 lg:px-8 lg:pt-24">
        <h2 className="max-w-[22ch] text-4xl leading-[1.05] font-extrabold lg:text-6xl">{t('try.title')}</h2>
        <p className="mt-3 mb-8 max-w-[56ch] text-lg text-ink-soft lg:mb-12 lg:text-xl">{t('try.text')}</p>
        <TrySite address={await dealerPattern()} kinds={BUSINESS_KINDS.map((k) => ({ key: k, label: t(`signup.kind.${k}`) }))} trades={pros!.trades.slice(0, 3).map((x) => t.place(x))} words={{ kind: t('signup.kind'), name: t('signup.business'), city: t('try.city'), colour: t('signup.colour'), start: t('try.start'), yours: t('try.yours'), sample: t('try.sample'), headline: t('home.headline'), headlineWork: t('trades.headline'), find: t('find.go'), ask: t('trades.ask'), site: t('try.site'), app: t('try.app'), today: t('nav.today'), leads: t('nav.leads'), visits: t('nav.visits'), deals: t('nav.deals'), commission: t('commission.title'), reports: t('nav.reports'), plots: t('nav.plots'), projects: t('home.projects'), enquiries: t('nav.enquiries'), quotes: t('nav.quotes'), services: t('nav.services'), reviews: t('nav.reviews'), care: t('nav.care'), team: t('nav.team') }} />
      </section>

      <section className="mx-auto max-w-7xl px-4 pt-14 lg:px-8 lg:pt-20">
        <div className="survey flex flex-col gap-7 rounded-xl bg-accent px-6 py-10 text-on-accent lg:flex-row lg:items-center lg:justify-between lg:px-14 lg:py-14">
          <div><h2 className="max-w-[20ch] text-4xl leading-[1.05] font-extrabold lg:text-5xl">{t('market.headline')}</h2><p className="mt-3 max-w-[52ch] text-lg">{t('market.promise')}</p><p className="mt-3 max-w-[52ch] text-lg">{t('market.promiseMore')}</p></div>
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
            <li key={k} className="card reveal flex flex-col rounded-xl p-6 lg:p-8">
              <h3 className="text-2xl leading-tight font-extrabold">{t(`signup.kind.${k}`)}</h3>
              <p className="mt-3 mb-5 text-lg text-ink-soft">{t(`market.for.${k}`)}</p>
              <StartLink kind={k} className="mt-auto inline-flex min-h-11 items-center gap-1.5 self-start text-lg font-semibold text-accent-text">{t('market.start')}<span className="sr-only">: {t(`signup.kind.${k}`)}</span><ArrowRight className="size-5" aria-hidden /></StartLink>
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
              <div key={p} className={cn('reveal flex flex-col justify-end rounded-xl p-6 lg:min-h-72 lg:p-9', i < 2 || i > 4 ? 'lg:col-span-3' : 'lg:col-span-2', i === 0 ? 'grid-field lit overflow-hidden border bg-night text-on-night' : i === 4 ? 'survey bg-accent text-on-accent' : 'card')}>
                <h3 className="text-2xl leading-tight font-extrabold lg:text-3xl">{t(`market.${p}`)}</h3>
                <p className={cn('mt-3 max-w-[52ch] text-lg', i === 0 ? 'text-on-night-soft' : i !== 4 && 'text-ink-soft')}>{t(`market.${p}Help`)}</p>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="text-4xl leading-[1.05] font-extrabold lg:text-6xl">{t('market.howTitle')}</h2>
          <ol className="mt-8 grid gap-8 lg:mt-14 lg:grid-cols-3 lg:gap-12">
            {(['market.step1', 'market.step2', 'market.step3'] as const).map((key, i) => (
              <li key={key} className="flex gap-5 border-t-2 border-accent pt-5 lg:block"><span aria-hidden className="tnum wide text-5xl leading-none font-extrabold text-accent-text lg:text-8xl">{i + 1}</span><p className="text-xl leading-snug font-medium lg:mt-6 lg:text-2xl">{t(key)}</p></li>
            ))}
          </ol>
        </section>

        <section className="lg:grid lg:grid-cols-2 lg:items-center lg:gap-16">
          <div>
            <h2 className="text-4xl leading-[1.05] font-extrabold lg:text-5xl">{t('market.trustTitle')}</h2>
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
          <p className="mt-6 text-lg">{t('market.languages', { list: LANGUAGES.map((l) => l.name).join(', ') })}</p>
        </section>

        <section className="grid-field lit overflow-hidden rounded-xl border bg-night text-on-night">
          <div className="flex min-h-96 flex-col items-start justify-center gap-7 px-6 py-14 lg:px-14"><h2 className="max-w-[16ch] text-4xl leading-[1.05] font-extrabold lg:text-6xl">{t('market.last')}</h2>{start}</div>
        </section>
      </div>
    </>
  )
}
