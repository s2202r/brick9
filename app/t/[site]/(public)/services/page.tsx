import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import { EnquiryForm } from '@/components/public/enquiry-form'
import { PageHead } from '@/components/public/page-head'
import { Offerings, offerPrice } from '@/components/public/trades'
import { enquiryChoices, metaFor, openPage, type SitePageProps } from '@/lib/server/site-page'

export const generateMetadata = metaFor('services', 'pages.servicesText')

export default async function Services({ params }: SitePageProps) {
  const page = await openPage(params, 'services')
  const { t, site, info } = page
  const { ticket, cities } = await enquiryChoices(page)
  const link = 'inline-flex min-h-11 items-center gap-1.5 text-lg font-semibold text-accent-text'
  return (
    <>
      <PageHead title={t('pages.services')} text={t('pages.servicesText', { tenant: site.name })}>
        {info.trades.length > 1 && <ul className="mt-5 flex flex-wrap gap-2">{info.trades.map((x) => <li key={x.id}><a href={`#${x.slug}`} className="press inline-flex min-h-11 items-center rounded-full border border-line-strong bg-surface px-4 font-semibold text-ink">{t.place(x)}</a></li>)}</ul>}
      </PageHead>
      <div className="mx-auto max-w-7xl space-y-14 px-4 pt-12 lg:px-8 lg:pt-16">
        {info.trades.map((x) => <section key={x.id} id={x.slug} className="scroll-mt-32"><h2 className="mb-6 text-4xl leading-[1.05] font-extrabold">{t.place(x)}</h2><Offerings trade={x} t={t} /></section>)}
        {info.works.length > 0 && info.pages.includes('works') && <p><Link href="/works" className={link}>{t('trades.seeWorks')}<ArrowRight className="size-5" aria-hidden /></Link></p>}
        <section id="ask" className="grid scroll-mt-32 gap-8 lg:grid-cols-[1fr_1.3fr] lg:gap-16">
          <div><h2 className="text-4xl leading-[1.05] font-extrabold">{t('trades.askTitle')}</h2><p className="mt-4 max-w-[46ch] text-lg text-ink-soft">{t('trades.askText', { tenant: site.name })}</p></div>
          <div className="card rounded-xl p-5 sm:p-8"><EnquiryForm kind="service" tenant={site.name} ticket={ticket} cities={cities} offers={info.trades.flatMap((x) => [{ value: x.id, label: t.place(x) }, ...x.offerings.map((o) => ({ value: o.id, label: `${o.name} · ${offerPrice(o, t)}` }))])} /></div>
        </section>
      </div>
    </>
  )
}
