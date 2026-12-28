import Link from 'next/link'
import { PageHead } from '@/components/public/page-head'
import { WorkCard } from '@/components/public/trades'
import { cardGrid } from '@/components/public/plot-card'
import { Button } from '@/components/ui/button'
import { metaFor, openPage, type SitePageProps } from '@/lib/server/site-page'

export const generateMetadata = metaFor('works', 'pages.worksText')

export default async function Works({ params }: SitePageProps) {
  const { t, site, info } = await openPage(params, 'works')
  const names = new Map(info.trades.map((x) => [x.id, t.place(x)]))
  return (
    <>
      <PageHead title={t('pages.works')} text={t('pages.worksText', { tenant: site.name })} />
      <div className="mx-auto max-w-7xl px-4 pt-12 lg:px-8 lg:pt-16">
        <ul className={cardGrid}>{info.works.map((w, i) => <WorkCard key={w.id} work={w} trade={names.size > 1 ? names.get(w.trade) : undefined} t={t} eager={i < 3} />)}</ul>
        <p className="mt-8 text-ink-soft">{t('trades.worksNote', { tenant: site.name })}</p>
        {info.pages.includes('services') && <Button asChild size="lg" className="mt-6"><Link href="/services#ask">{t('trades.askTitle')}</Link></Button>}
      </div>
    </>
  )
}
