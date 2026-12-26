import Link from 'next/link'
import { CityPicker } from '@/components/public/city-picker'
import { MyVisitLink } from '@/components/public/my-visit-link'
import { TrayBar } from '@/components/public/tray'
import { LanguagePicker } from '@/components/ui/language'
import { OfflineBanner } from '@/components/ui/offline-banner'
import { getT } from '@/lib/server/lang'
import { chosenCity, siteInfo } from '@/lib/server/public'
import { getSite } from '@/lib/server/site'

export default async function PublicLayout({ children, params }: { children: React.ReactNode; params: Promise<{ site: string }> }) {
  const t = await getT()
  const site = await getSite((await params).site)
  const info = await siteInfo(site.tenantId)
  const city = await chosenCity(info)
  const link = 'inline-flex min-h-11 items-center underline decoration-line-strong underline-offset-4'
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-surface focus:px-4 focus:py-3 focus:shadow-lift">{t('site.skip')}</a>
      <OfflineBanner />
      {site.isSample && <p className="bg-warning-soft px-4 py-2 text-center text-base font-medium text-warning">{t('site.sample')}</p>}
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 lg:px-8 lg:py-3">
          <Link href="/" className="mr-auto flex min-h-11 items-center gap-3">
            {info.hasLogo && <img src={`/media/logo/480?v=${info.assetVersion}`} alt="" className="h-10 w-auto max-w-32 object-contain" />}
            <span className="wide text-xl leading-tight font-extrabold">{site.name}</span>
          </Link>
          <MyVisitLink />
          {city && info.cities.length > 1 && <CityPicker current={city.slug} cities={info.cities.map((c) => ({ slug: c.slug, name: t.place(c) }))} />}
          <LanguagePicker />
        </div>
      </header>
      <main id="main">{children}</main>
      <footer className="mt-16 border-t border-line bg-surface">
        <div className="mx-auto grid max-w-6xl gap-x-12 gap-y-6 px-4 py-10 lg:grid-cols-[1.4fr_1fr_1fr] lg:px-8">
          <div>
            <p className="wide text-xl font-extrabold">{site.name}</p>
            {info.legalName && <p className="mt-1 text-ink-soft">{info.legalName}</p>}
            {info.address && <p className="mt-1 max-w-[40ch] whitespace-pre-line text-ink-soft">{info.address}</p>}
            {info.rera.map((r) => <p key={r.number} className="mt-1 text-ink-soft">{t.place(r)}: {t('site.rera', { number: r.number })}</p>)}
          </div>
          <ul>
            {site.contactPhone && <li><a className={link} href={`tel:${site.contactPhone}`}>{t('home.call')}: {site.contactPhone}</a></li>}
            {info.email && <li><a className={link} href={`mailto:${info.email}`}>{info.email}</a></li>}
            <li><Link className={link} href="/contact">{t('site.contact')}</Link></li>
          </ul>
          <ul>
            <li><Link className={link} href="/plots">{t('site.backToPlots')}</Link></li>
            <li><Link className={link} href="/privacy">{t('site.privacy')}</Link></li>
            <li><Link className={link} href="/terms">{t('site.terms')}</Link></li>
            <li><Link className={link} href="/app" prefetch={false}>{t('home.staff')}</Link></li>
          </ul>
        </div>
      </footer>
      <TrayBar />
    </>
  )
}
