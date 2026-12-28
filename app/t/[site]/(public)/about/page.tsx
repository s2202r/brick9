import { MapPin, Phone } from 'lucide-react'
import Link from 'next/link'
import { PageHead } from '@/components/public/page-head'
import { Button } from '@/components/ui/button'
import { metaFor, openPage, type SitePageProps } from '@/lib/server/site-page'

export const generateMetadata = metaFor('about', 'pages.aboutText')

export default async function About({ params }: SitePageProps) {
  const { t, site, info } = await openPage(params, 'about')
  return (
    <>
      <PageHead title={site.name} text={t('pages.aboutText', { tenant: site.name })} />
      <div className="mx-auto grid max-w-7xl gap-10 px-4 pt-12 lg:grid-cols-[1.6fr_1fr] lg:gap-16 lg:px-8 lg:pt-16">
        <p className="max-w-[62ch] text-xl leading-relaxed whitespace-pre-line">{info.about}</p>
        <aside className="card h-fit space-y-5 rounded-xl p-6">
          {(info.legalName || info.address) && <address className="not-italic"><span className="block text-lg font-bold">{info.legalName || site.name}</span><span className="block whitespace-pre-line text-ink-soft">{info.address}</span></address>}
          {info.rera.map((r) => <p key={r.number}>{t.place(r)}: {t('site.rera', { number: r.number })}</p>)}
          {info.cities.length > 0 && <p className="flex items-start gap-2"><MapPin className="mt-0.5 size-5 shrink-0 text-accent-text" aria-hidden />{info.cities.map((c) => t.place(c)).join(', ')}</p>}
          {site.contactPhone && <Button asChild block><a href={`tel:${site.contactPhone}`}><Phone />{t('home.call')}</a></Button>}
          <Button asChild block variant="secondary"><Link href={site.sells ? '/plots' : '/contact'}>{t(site.sells ? 'pages.find' : 'site.contact')}</Link></Button>
        </aside>
      </div>
    </>
  )
}
