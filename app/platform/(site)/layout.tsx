import { LogOut } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { Skyline } from '@/components/art/skyline'
import { InstallNotice } from '@/components/public/install-notice'
import { NavSheet } from '@/components/public/nav-sheet'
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
  const link = 'inline-flex min-h-11 items-center underline decoration-on-night-soft/60 underline-offset-4'
  return (
    <div>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-surface focus:px-4 focus:py-3 focus:shadow-lift">{t('site.skip')}</a>
      <OfflineBanner />
      <header className="sticky top-0 z-30 border-b border-line bg-surface shadow-soft">
        <div className="mx-auto flex max-w-7xl items-center gap-2 px-4 py-2.5 sm:gap-4 lg:px-8 lg:py-3.5">
          <Link href="/" className="mr-auto inline-flex min-h-11 min-w-0 items-center"><BrandMark logo={look.logo && `/media/logo/480?v=${look.version}`} name={await platformName()} tagline={look.tagline} showName={look.showName} /></Link>
          <Link href="/dealers" className="hidden min-h-11 items-center px-1 font-semibold sm:inline-flex">{t('dealers.nav')}</Link>
          <Link href="/professionals" className="hidden min-h-11 items-center px-1 font-semibold sm:inline-flex">{t('pros.nav')}</Link>
          <Link href="/pricing" className="hidden min-h-11 items-center px-1 font-semibold sm:inline-flex">{t('market.pricing')}</Link>
          <Link href={mine.href} prefetch={false} className="hidden min-h-11 items-center px-1 font-semibold sm:inline-flex">{mine.label}</Link>
          <LanguagePicker compact /><ModeButton className="max-sm:hidden" />
          {account ? <form action={leave} className="hidden sm:block"><Button type="submit" size="sm" variant="secondary" className="rounded-full"><LogOut aria-hidden />{t('profile.logout')}</Button></form>
            : <Button asChild size="sm" className="hidden rounded-full sm:inline-flex"><Link href="/signup">{t('market.start')}</Link></Button>}
          <NavSheet alone links={[{ href: '/dealers', label: t('dealers.nav') }, { href: '/professionals', label: t('pros.nav') }, { href: '/#business', label: t('market.forBusiness') }, { href: '/pricing', label: t('market.pricing') }, mine]}
            out={account && <form action={leave}><Button type="submit" block variant="secondary"><LogOut aria-hidden />{t('profile.logout')}</Button></form>} />
        </div>
        {!account && <InstallNotice icon={`/mark?v=${look.version}`} />}
      </header>
      <CatchInstall />
      <main id="main">{children}</main>
      <footer className="dusk mt-16 bg-night text-on-night">
        <div className="sky relative h-20 overflow-hidden lg:h-36"><Skyline name={'platform'} className="absolute inset-0 size-full" /></div>
        <div className="mx-auto grid max-w-7xl gap-x-12 gap-y-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr] lg:px-8 lg:py-14">
          <div>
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
