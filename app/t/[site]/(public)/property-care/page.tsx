import { CareForm } from '@/components/public/care-form'
import { PageHead } from '@/components/public/page-head'
import { Check } from 'lucide-react'
import { Model, type ModelName } from '@/components/art/model'
import { CARE_TYPES, ITEMS, type CareService, type Months } from '@/lib/domain/care'
import { formatRupees } from '@/lib/domain/money'
import { enquiryChoices, metaFor, openPage, type SitePageProps } from '@/lib/server/site-page'

export const generateMetadata = metaFor('property-care', 'pages.careText')

const CARE_MODEL = { check: 'field', care: 'house', caretaker: 'villa', work: 'build-3' } as const satisfies Record<CareService, ModelName>

export default async function PropertyCare({ params }: SitePageProps) {
  const page = await openPage(params, 'property-care')
  const { t, site, info } = page
  const { ticket, cities } = await enquiryChoices(page)
  const price = (s: (typeof info.services)[number]) => (s.pricePaise === null ? t('care.afterTalk') : formatRupees(s.pricePaise))
  return (
    <>
      <PageHead title={t('pages.property-care')} text={t('pages.careText', { tenant: site.name })} />
      <div className="mx-auto max-w-7xl px-4 pt-10 lg:px-8 lg:pt-14">
        <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 lg:gap-6">
          {info.services.map((s) => (
            <li key={s.id} className="card lift flex flex-col overflow-hidden rounded-xl">
              <div className="stage relative h-44 overflow-hidden lg:h-52"><Model name={CARE_MODEL[s.kind]} className="zoom absolute inset-0 size-full" /></div>
              <div className="flex flex-1 flex-col p-5 lg:p-6">
              <p className="font-medium text-accent-text">{t(`care.kind.${s.kind}`)}</p>
              <h2 className="mt-1 text-2xl leading-tight font-bold">{s.name}</h2>
              <p className="mt-2 mb-5 whitespace-pre-line text-ink-soft">{s.detail || t(`care.kindText.${s.kind}`)}</p>
              <p className="mt-auto leading-tight"><span className="tnum wide text-3xl font-extrabold">{price(s)}</span>{s.months && <span className="mt-1 block text-ink-soft">{s.kind === 'caretaker' ? t('care.eachMonth') : `${t('care.eachVisit')} · ${t(`care.months.${s.months as Months}`)}`}</span>}</p>
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-12 grid gap-10 lg:mt-16 lg:grid-cols-2 lg:gap-14">
          <div>
            <section>
              <h2 className="text-3xl font-bold">{t('pages.careSee')}</h2>
              <ul className="panel mt-4">{ITEMS.map((i) => <li key={i} className="flex items-center gap-3 py-3 text-lg leading-snug"><Check className="size-5 shrink-0 text-accent-text" aria-hidden />{t(`care.item.${i}`)}</li>)}</ul>
              <p className="mt-4 text-lg">{t('pages.carePhotos')}</p>
            </section>
            <section className="mt-10">
              <h2 className="text-3xl font-bold">{t('pages.careHow')}</h2>
              <ol className="mt-4 space-y-4">{([1, 2, 3, 4] as const).map((n) => <li key={n} className="flex gap-4 text-lg leading-snug"><span aria-hidden className="tnum wide w-7 shrink-0 text-2xl font-extrabold text-accent-text">{n}</span>{t(`pages.careStep${n}`, { tenant: site.name })}</li>)}</ol>
            </section>
            <section className="mt-10 rounded-lg bg-sunken p-5"><h2 className="text-xl font-bold">{t('pages.careNot')}</h2><p className="mt-2">{t('care.limits', { tenant: site.name })}</p></section>
          </div>
          <section aria-label={t('enq.careSend')} className="card h-fit overflow-hidden rounded-xl">
            <div className="p-5 sm:p-8">              <CareForm ticket={ticket} tenant={site.name} cities={cities} types={CARE_TYPES.map((k) => ({ value: k, label: t(`type.${k}`) }))} services={info.services.map((s) => ({ value: s.id, label: `${s.name} · ${price(s)}` }))} /></div>
          </section>
        </div>
      </div>
    </>
  )
}
