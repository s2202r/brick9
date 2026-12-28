import { LogOut } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { Skyline } from '@/components/art/skyline'
import { InstallNotice } from '@/components/public/install-notice'
import { NavSheet } from '@/components/public/nav-sheet'
import { SiteHeader } from '@/components/public/site-header'
import { Tilt } from '@/components/ui/tilt'
import { Model } from '@/components/art/model'
import { BrandMark } from '@/components/ui/brand-mark'
import { Button } from '@/components/ui/button'
import { CatchInstall } from '@/components/ui/catch-install'
import { ModeButton } from '@/components/ui/mode'
import { LanguagePicker } from '@/components/ui/language'
import { OfflineBanner } from '@/components/ui/offline-banner'
import { POLICIES, policyPath } from '@/lib/domain/policies'
import { currentUserId, platformAdmin } from '@/lib/server/access'
import { leave } from '@/lib/server/signup'
import { platformName } from '@/lib/server/platform'
import { getT } from '@/lib/server/lang'
import { platformLook, platformTerms } from '@/lib/server/public'

export const generateMetadata = async (): Promise<Metadata> => ({ manifest: '/site.webmanifest', appleWebApp: { capable: true, title: await platformName() }, icons: { icon: `/mark?v=${(await platformLook()).version}`, apple: `/mark?size=180&v=${(await platformLook()).version}` } })

export default async function PlatformSite({ children }: { children: React.ReactNode }) {
  const [t, { seller }, look] = await Promise.all([getT(), platformTerms(), platformLook()])
  // The admin's account is the panel; everybody else's is the list of their businesses.
  const account = !(await currentUserId()) ? null : (await platformAdmin()) ? '/admin' : '/onboarding'
  const mine = { href: account ?? '/signup', label: t(account ? 'site.account' : 'market.login') }
  const links = [{ href: '/dealers', label: t('dealers.nav') }, { href: '/professionals', label: t('pros.nav') }, { href: '/#business', label: t('market.forBusiness') }, { href: '/pricing', label: t('market.pricing') }]
  const link = 'wrap-anywhere inline-flex min-h-11 items-center underline decoration-on-night-soft/60 underline-offset-4'
  return (
    <div className="relative isolate">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-surface focus:px-4 focus:py-3 focus:shadow-lift">{t('site.skip')}</a>
      <OfflineBanner />
      <Tilt />
      <SiteHeader links={links} menu={[...links, mine]} below={!account && <InstallNotice icon={`/mark?v=${look.version}`} />}
        brand={<BrandMark logo={look.logo && `/media/logo/480?v=${look.version}`} name={await platformName()} tagline={look.tagline} showName={look.showName} />}
        tools={<>
          <LanguagePicker compact bare /><ModeButton className="max-sm:hidden" />
          <Link href={mine.href} prefetch={false} className="hidden min-h-11 items-center rounded-full px-3 font-semibold whitespace-nowrap hover:bg-sunken sm:inline-flex">{mine.label}</Link>
          {account ? <form action={leave} className="hidden sm:block"><Button type="submit" size="sm" variant="secondary" className="rounded-full whitespace-nowrap"><LogOut aria-hidden />{t('profile.logout')}</Button></form>
            : <Button asChild size="sm" className="hidden rounded-full whitespace-nowrap sm:inline-flex"><Link href="/signup">{t('market.start')}</Link></Button>}
          <NavSheet alone links={[...links, mine]}
            out={account && <form action={leave}><Button type="submit" block variant="secondary"><LogOut aria-hidden />{t('profile.logout')}</Button></form>} />
        </>} />
      <CatchInstall />
      <main id="main">{children}</main>
      <footer className="dusk mt-16 bg-night text-on-night">
        <div className="sky relative h-20 overflow-hidden lg:h-36"><Skyline name={'platform'} className="absolute inset-0 size-full" /></div>
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-x-5 gap-y-8 px-4 py-10 sm:gap-x-12 lg:grid-cols-[1.6fr_1fr_1fr] lg:px-8 lg:py-14">
          <div className="col-span-2 lg:relative lg:col-span-1 lg:pb-56">
            <Model name="villa" night className="absolute bottom-0 -left-6 h-56 w-auto max-lg:hidden" />
            <p className="wide text-2xl font-extrabold">{await platformName()}</p>
            {look.tagline && <p className="mt-1 text-lg text-on-night-soft">{look.tagline}</p>}
            {seller && <p className="mt-1 max-w-[40ch] whitespace-pre-line text-on-night-soft">{seller.name}{'\n'}{seller.address}</p>}
          </div>
          <ul>
            {seller?.phone && <li><a className={link} href={`tel:${seller.phone}`}>{seller.phone}</a></li>}
            {seller?.email && <li><a className={link} href={`mailto:${seller.email}`}>{seller.email}</a></li>}
            <li><Link prefetch={false} className={link} href="/dealers">{t('dealers.find')}</Link></li>
            <li><Link prefetch={false} className={link} href="/professionals">{t('pros.title')}</Link></li>
            <li><Link prefetch={false} className={link} href="/#business">{t('market.forBusiness')}</Link></li>
            <li><Link prefetch={false} className={link} href="/pricing">{t('market.pricing')}</Link></li>
            <li><Link prefetch={false} className={link} href={account ?? '/signup'}>{t(account ? 'site.account' : 'market.mine')}</Link></li>
          </ul>
          <ul>{POLICIES.platform.map((p) => <li key={p}><Link prefetch={false} className={link} href={policyPath(p)}>{t(`policy.${p}`)}</Link></li>)}</ul>
        </div>
      </footer>
    </div>
  )
}
