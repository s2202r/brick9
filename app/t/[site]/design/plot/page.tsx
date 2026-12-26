import { notFound } from 'next/navigation'
import { ArrowLeft, FileCheck2, Scale } from 'lucide-react'
import { PlotScene } from '@/components/plot/plot-scene'
import { PlotOutline } from '@/components/plot/plot-outline'
import { formatPriceShort, formatRupees } from '@/lib/domain/money'
import { getT } from '@/lib/server/lang'
import { designPreviewEnabled } from '@/lib/server/env'
import { getSite } from '@/lib/server/site'
import { samplePlot as plot } from '@/tests/fixtures/design'
import { PlotActions } from './plot-actions'

export default async function PlotDesign({ params }: { params: Promise<{ site: string }> }) {
  const t = await getT()
  const words = { lakh: t('unit.lakh'), crore: t('unit.crore') }
  if (!designPreviewEnabled()) notFound()
  const site = await getSite((await params).site)
  const facts = [
    [t('plot.fact.dimensions'), `${plot.frontFt} × ${plot.depthFt} ft`],
    [t('plot.fact.road'), t('unit.ft', { n: plot.roadFt })],
    [t('plot.fact.facing'), t(`facing.${plot.facing}`)],
  ]
  const ft = (n: number) => t('unit.ft', { n })

  return (
    <div className="pb-48 lg:pb-16">
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 lg:px-8 lg:py-5">
        <a href="#similar" className="inline-flex min-h-11 items-center gap-1.5 font-medium text-accent-text"><ArrowLeft className="size-5" />{t('site.backToPlots')}</a>
        <span className="text-xl leading-tight font-bold">{site.name}</span>
      </header>

      <main className="mx-auto max-w-6xl lg:grid lg:grid-cols-[minmax(0,1.55fr)_minmax(20rem,1fr)] lg:gap-x-12 lg:px-8">
        <figure>
          <PlotScene
            animate scenery={site.scenery} frontM={plot.frontM} depthM={plot.depthM} roadM={plot.roadM}
            labels={{ front: ft(plot.frontFt), depth: ft(plot.depthFt), road: t('plot.road', { n: plot.roadFt }), alt: t('plot.sceneAlt', { front: plot.frontFt, depth: plot.depthFt, road: plot.roadFt }) }}
            className="aspect-[4/3] w-full lg:rounded-lg"
          />
          <figcaption className="px-4 pt-2 text-base text-ink-soft lg:px-0">{t('plot.sceneNote')}</figcaption>
        </figure>

        <div className="px-4 pt-5 lg:row-span-2 lg:px-0 lg:pt-0">
          <div className="lg:sticky lg:top-8">
            <p className="font-medium text-ink-soft">{plot.area}, {plot.city} · {plot.code}</p>
            <h1 className="tnum mt-1 text-[1.75rem] leading-[1.05] font-bold lg:text-5xl">{formatPriceShort(plot.pricePaise, words)}</h1>
            <p className="tnum mt-2 text-xl font-medium">{plot.sizeLabel} <span className="font-normal text-ink-soft">({plot.sqftLabel})</span></p>
            <p className="tnum text-ink-soft">{t('plot.rate', { rate: formatRupees(plot.ratePaise) })}</p>
            <dl className="mt-5 grid grid-cols-3 border-y border-line-strong">
              {facts.map(([k, v], i) => (
                <div key={k} className={i ? 'border-l border-line py-3 pl-3' : 'py-3'}>
                  <dt className="text-base text-ink-soft">{k}</dt>
                  <dd className="tnum font-semibold">{v}</dd>
                </div>
              ))}
            </dl>
            <div className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface px-4 pt-3 pb-safe lg:static lg:mt-6 lg:rounded-lg lg:border lg:p-5">
              <PlotActions size="100" already={['120']} />
            </div>
          </div>
        </div>

        <div className="space-y-9 px-4 pt-8 lg:px-0">
          <section>
            <h2 className="flex items-center gap-2 text-2xl font-bold"><FileCheck2 className="size-6 text-success" />{t('plot.papers')}</h2>
            <p className="mt-1 font-semibold text-success">{t('plot.papersChecked', { tenant: site.name, date: plot.checkedOn })}</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 marker:text-line-strong">
              <li>{t('plot.check.layout')}</li>
              <li>{t('plot.check.title')}</li>
            </ul>
            <p className="mt-2 text-ink-soft">{t('plot.check.advice')}</p>
          </section>
          <section>
            <h2 className="flex items-center gap-2 text-2xl font-bold"><Scale className="size-6" />{t('plot.rules')}</h2>
            <p className="mt-1 font-semibold">{t('plot.rules.askUs')}</p>
            <p className="mt-1 max-w-[60ch] text-ink-soft">{t('plot.rules.advice', { state: plot.state })}</p>
          </section>
          <section>
            <h2 className="text-2xl font-bold">{t('plot.about')}</h2>
            <p className="mt-1 max-w-[60ch]">{plot.description}</p>
          </section>
        </div>

        <section id="similar" className="px-4 pt-10 lg:col-span-2 lg:px-0">
          <h2 className="text-2xl font-bold">{t('plot.similar')}</h2>
          <ul className="mt-3 divide-y divide-line border-y border-line lg:grid lg:grid-cols-3 lg:divide-x lg:divide-y-0">
            {plot.similar.map((p) => (
              <li key={p.code}>
                <a href="#" className="flex min-h-20 items-center gap-4 py-3 lg:px-5">
                  <PlotOutline className="size-14" label={p.sizeShort} />
                  <span className="min-w-0 flex-1">
                    <span className="tnum block text-lg leading-snug font-bold">{formatPriceShort(p.price, words)}</span>
                    <span className="tnum block text-ink-soft">{p.size} · {p.area} · {t('plot.road', { n: p.road })}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <footer className="mx-auto max-w-6xl px-4 pt-10 text-base text-ink-soft lg:px-8">
        {site.name}{site.reraNumber && <> · {t('site.rera', { number: site.reraNumber })}</>}
      </footer>
    </div>
  )
}
