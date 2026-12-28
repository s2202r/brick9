import { Phone, UserRound } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { LogoutButton } from '@/components/away/logout'
import { CityPicker } from '@/components/public/city-picker'
import { Skyline } from '@/components/art/skyline'
import { InstallNotice } from '@/components/public/install-notice'
import { MyVisitLink } from '@/components/public/my-visit-link'
import { NavSheet } from '@/components/public/nav-sheet'
import { SiteBar } from '@/components/public/site-bar'
import { SocialLinks } from '@/components/public/social-links'
import { TrayBar } from '@/components/public/tray'
import { BrandMark } from '@/components/ui/brand-mark'
import { Button } from '@/components/ui/button'
import { CatchInstall } from '@/components/ui/catch-install'
import { ModeButton } from '@/components/ui/mode'
import { LanguagePicker } from '@/components/ui/language'
import { StaffWords } from '@/components/ui/staff-words'
import { OfflineBanner } from '@/components/ui/offline-banner'
import { pageHref, pageIsOpen, SITE_PAGES } from '@/lib/domain/pages'
import { POLICIES, policyPath } from '@/lib/domain/policies'
import { currentUserId } from '@/lib/server/access'
import { getT } from '@/lib/server/lang'
import { chosenCity, livePlots, siteInfo } from '@/lib/server/public'
import { getSite } from '@/lib/server/site'

export async function generateMetadata({ params }: { params: Promise<{ site: string }> }): Promise<Metadata> {
  return { manifest: '/site.webmanifest', appleWebApp: { capable: true, title: (await getSite((await params).site)).name } }
}

export default async function PublicLayout({ children, params }: { children: React.ReactNode; params: Promise<{ site: string }> }) {
  const t = await getT()
  const site = await getSite((await params).site)
  const info = await siteInfo(site.tenantId)
  const [city, plots] = await Promise.all([chosenCity(info), livePlots(site.tenantId)])
  const hasProjects = plots.some((p) => p.type === 'project')
  const links = [...SITE_PAGES.filter((p) => pageIsOpen(p, { ...info, sells: site.sells }, hasProjects)).map((p) => ({ href: pageHref(p), label: t(`pages.${p}`) })), { href: '/contact', label: t('site.contact') }]
  const signedIn = (await currentUserId()) !== null
  const account = t(signedIn ? 'site.account' : 'home.staff')
  const menu = [...links, { href: '/app', label: account }]
  const out = signedIn && <StaffWords><LogoutButton home block /></StaffWords>
  const cities = info.cities.map((c) => ({ slug: c.slug, name: t.place(c) }))
  const link = 'inline-flex min-h-11 items-center underline decoration-on-night-soft/60 underline-offset-4'
  return (
    <div>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-surface focus:px-4 focus:py-3 focus:shadow-lift">{t('site.skip')}</a>
      <OfflineBanner />
      {site.isSample && <p className="bg-warning-soft px-4 py-2 text-center text-base font-medium text-warning">{t('site.sample')}</p>}
      <header className="print:hidden sticky top-0 z-30 border-b border-line bg-surface shadow-soft">
        <div className="mx-auto flex max-w-7xl items-center gap-2 px-4 py-2.5 sm:gap-3 lg:gap-5 lg:px-8 lg:py-3.5">
          <Link href="/" className="mr-auto flex min-h-11 min-w-0 items-center">
            <BrandMark logo={info.hasLogo ? `/media/logo/480?v=${info.assetVersion}` : null} name={site.name} tagline={site.tagline} showName={site.showName} />
          </Link>
          <MyVisitLink />
          {city && cities.length > 1 && <CityPicker current={city.slug} cities={cities} />}
          <LanguagePicker compact />
          <ModeButton className="max-sm:hidden" />
          <Link href="/app" prefetch={false} aria-label={account} title={account} className="press grid size-11 shrink-0 place-items-center rounded-full border border-line bg-surface font-semibold max-sm:hidden lg:flex lg:w-auto lg:gap-2 lg:px-4"><UserRound className="size-5" aria-hidden /><span className="hidden lg:inline">{t(signedIn ? 'site.account' : 'login.short')}</span></Link>
          {signedIn && <div className="hidden lg:block"><StaffWords><LogoutButton home size="sm" variant="quiet" /></StaffWords></div>}
          {site.contactPhone && <Button asChild size="sm" className="hidden rounded-full sm:inline-flex"><a href={`tel:${site.contactPhone}`}><Phone />{t('home.call')}</a></Button>}
          <NavSheet links={menu} out={out} />
        </div>
        <nav aria-label={t('common.menu')} className="hidden border-t border-line lg:block">
          <ul className="mx-auto flex max-w-7xl flex-wrap justify-between gap-x-1 px-5">
            {/* The calculators give way when the row is full. They stay in the footer. */}
            {links.filter((l) => links.length <= 9 || !['/area-converter', '/emi-calculator'].includes(l.href)).map((l) => <li key={l.href}><Link prefetch={l.href === '/plots' ? undefined : false} href={l.href} className="inline-flex min-h-11 items-center rounded-md px-2 font-semibold xl:px-3 whitespace-nowrap hover:bg-sunken hover:text-accent-text">{l.label}</Link></li>)}
          </ul>
        </nav>
        {!signedIn && <InstallNotice icon={`/app-icon/192?v=${info.assetVersion}`} />}
      </header>
      <CatchInstall />
      <main id="main">{children}</main>
      <footer className="print:hidden dusk mt-16 bg-night text-on-night">
        <div className="sky relative h-20 overflow-hidden lg:h-36"><Skyline name={site.name} className="absolute inset-0 size-full" /></div>
        <div className="mx-auto grid max-w-7xl gap-x-12 gap-y-8 px-4 py-10 lg:grid-cols-[1.6fr_1fr_1fr] lg:px-8 lg:py-14">
          <div>
            <p className="wide text-2xl leading-tight font-extrabold">{site.name}</p>
            {site.tagline && <p className="mt-1 text-lg text-on-night-soft">{site.tagline}</p>}
            {info.legalName && <p className="mt-2 text-on-night-soft">{info.legalName}</p>}
            {info.address && <p className="mt-1 max-w-[40ch] whitespace-pre-line text-on-night-soft">{info.address}</p>}
            {info.rera.map((r) => <p key={r.number} className="mt-1 text-on-night-soft">{t.place(r)}: {t('site.rera', { number: r.number })}</p>)}
            <SocialLinks links={info.social} label={t('site.follow')} />
          </div>
          <ul>
            {site.contactPhone && <li><a className={link} href={`tel:${site.contactPhone}`}>{t('home.call')}: {site.contactPhone}</a></li>}
            {info.email && <li><a className={link} href={`mailto:${info.email}`}>{info.email}</a></li>}
            {links.map((l) => <li key={l.href}><Link prefetch={false} className={link} href={l.href}>{l.label}</Link></li>)}
          </ul>
          <ul>
            {POLICIES.site.map((p) => <li key={p}><Link prefetch={false} className={link} href={policyPath(p)}>{t(`policy.${p}`)}</Link></li>)}
            <li><Link prefetch={false} className={link} href="/app">{account}</Link></li>
          </ul>
        </div>
      </footer>
      <div className="print:hidden"><SiteBar words={{ menu: t('common.menu'), home: t('bar.home'), find: t(site.sells ? 'bar.find' : 'bar.services'), call: t('home.call'), login: t(signedIn ? 'site.account' : 'login.short') }} phone={site.contactPhone} property={site.sells !== null} city={city?.slug} cities={cities} links={menu} out={out} /></div>
      <TrayBar />
    </div>
  )
}
