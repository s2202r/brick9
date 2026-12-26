import type { Metadata } from 'next'
import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import { PriceCard } from '@/components/platform/price'
import { HeroSlider } from '@/components/public/hero-slider'
import { PlotScene } from '@/components/plot/plot-scene'
import { Button } from '@/components/ui/button'
import { LANGUAGES } from '@/lib/i18n'
import { platformName } from '@/lib/server/env'
import { getT } from '@/lib/server/lang'
import { platformLook, platformTerms } from '@/lib/server/public'

export const generateMetadata = async (): Promise<Metadata> => { const t = await getT(); return { title: { absolute: `${platformName()}: ${t('market.headline')}` }, description: t('market.promise') } }

const parts = ['site', 'papers', 'lead', 'visit', 'money'] as const

export default async function Marketing() {
  const [t, terms, look] = [await getT(), await platformTerms(), await platformLook()]
  const start = <Button asChild size="lg"><Link href="/signup">{t('market.start')}<ArrowRight aria-hidden /></Link></Button>
  return (
    <>
      <section className="relative">
        {look.slides.length > 0
          ? <HeroSlider count={look.slides.length} version={look.version} className="h-[36dvh] max-h-[40rem] min-h-60 w-full lg:h-[64dvh] object-cover" />
          : <PlotScene keep="top" animate frontM={12} depthM={12} roadM={6} scenery="hills" labels={{ front: '', depth: '', road: null, alt: '' }} className="h-[36dvh] max-h-[40rem] min-h-60 w-full lg:h-[64dvh]" />}
        <div className="relative mx-auto -mt-16 max-w-6xl px-3 lg:-mt-52 lg:px-8">
          <div className="card rounded-xl p-5 shadow-lift sm:p-8 lg:max-w-2xl lg:p-10">
            <h1 className="text-[2.375rem] leading-[1.05] font-extrabold lg:text-6xl">{t('market.headline')}</h1>
            <p className="mt-3 text-lg text-ink-soft lg:text-xl">{t('market.promise')}</p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">{start}<Button asChild size="lg" variant="secondary"><Link href="/pricing">{t('market.seePrice')}</Link></Button></div>
            {terms.freeCredits > 0 && <p className="mt-4 font-medium">{t('market.free', { n: terms.freeCredits })}</p>}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-20 px-4 pt-16 lg:space-y-28 lg:px-8 lg:pt-24">
        <section>
          <h2 className="max-w-[18ch] text-4xl leading-[1.05] font-extrabold lg:text-6xl">{t('market.whatTitle')}</h2>
          <div className="mt-8 border-t border-line lg:mt-14">
            {parts.map((p) => (
              <div key={p} className="grid gap-x-12 gap-y-2 border-b border-line py-7 lg:grid-cols-[5fr_7fr] lg:py-10">
                <h3 className="text-2xl leading-tight font-bold lg:text-3xl">{t(`market.${p}`)}</h3>
                <p className="max-w-[58ch] text-lg text-ink-soft lg:text-xl">{t(`market.${p}Help`)}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="survey rounded-xl bg-accent px-5 py-9 text-on-accent sm:px-10 sm:py-14">
          <h2 className="text-4xl leading-tight font-extrabold">{t('market.howTitle')}</h2>
          <ol className="mt-8 grid gap-8 lg:grid-cols-3 lg:gap-12">
            {(['market.step1', 'market.step2', 'market.step3'] as const).map((key, i) => (
              <li key={key} className="flex gap-5 lg:block"><span aria-hidden className="tnum wide text-5xl leading-none font-extrabold lg:text-7xl">{i + 1}</span><p className="text-lg leading-snug font-medium lg:mt-4 lg:text-xl">{t(key)}</p></li>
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
            {(['1', '2', '3', '4'] as const).map((n) => (
              <details key={n} className="group py-1">
                <summary className="flex min-h-14 cursor-pointer items-center justify-between gap-4 text-lg font-semibold">{t(`market.q${n}`)}<span aria-hidden className="text-2xl text-accent-text transition-transform group-open:rotate-45">+</span></summary>
                <p className="max-w-[62ch] pb-5 text-lg text-ink-soft">{t(`market.a${n}`)}</p>
              </details>
            ))}
          </div>
          <p className="mt-6 text-lg">{t('market.languages', { list: LANGUAGES.map((l) => l.name).join(', ') })}</p>
        </section>

        <section className="flex flex-col items-start gap-5 pb-4">
          <h2 className="max-w-[20ch] text-4xl leading-[1.05] font-extrabold lg:text-6xl">{t('market.last')}</h2>
          {start}
        </section>
      </div>
    </>
  )
}
