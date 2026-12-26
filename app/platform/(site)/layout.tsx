import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { LanguagePicker } from '@/components/ui/language'
import { OfflineBanner } from '@/components/ui/offline-banner'
import { platformName } from '@/lib/server/env'
import { getT } from '@/lib/server/lang'
import { platformLook, platformTerms } from '@/lib/server/public'

export default async function PlatformSite({ children }: { children: React.ReactNode }) {
  const [t, { seller }, look] = [await getT(), await platformTerms(), await platformLook()]
  const link = 'inline-flex min-h-11 items-center underline decoration-line-strong underline-offset-4'
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-surface focus:px-4 focus:py-3 focus:shadow-lift">{t('site.skip')}</a>
      <OfflineBanner />
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 lg:px-8 lg:py-3">
          <Link href="/" className="wide mr-auto inline-flex min-h-11 items-center gap-3 text-xl leading-tight font-extrabold">{look.logo && <img src={`/media/logo/480?v=${look.version}`} alt="" className="h-10 w-auto max-w-32 object-contain" />}{platformName()}</Link>
          <Link href="/pricing" className="inline-flex min-h-11 items-center px-1 font-semibold">{t('market.pricing')}</Link>
          <LanguagePicker />
          <Button asChild size="sm" className="hidden sm:inline-flex"><Link href="/signup">{t('market.start')}</Link></Button>
        </div>
      </header>
      <main id="main">{children}</main>
      <footer className="mt-16 border-t border-line bg-surface">
        <div className="mx-auto grid max-w-6xl gap-x-12 gap-y-6 px-4 py-10 sm:grid-cols-2 lg:px-8">
          <div>
            <p className="wide text-xl font-extrabold">{platformName()}</p>
            {seller && <p className="mt-1 max-w-[40ch] whitespace-pre-line text-ink-soft">{seller.name}{'\n'}{seller.address}</p>}
          </div>
          <ul>
            {seller?.phone && <li><a className={link} href={`tel:${seller.phone}`}>{seller.phone}</a></li>}
            {seller?.email && <li><a className={link} href={`mailto:${seller.email}`}>{seller.email}</a></li>}
            <li><Link className={link} href="/pricing">{t('market.pricing')}</Link></li>
            <li><Link className={link} href="/terms">{t('market.terms')}</Link></li>
            <li><Link className={link} href="/signup">{t('market.mine')}</Link></li>
          </ul>
        </div>
      </footer>
    </>
  )
}
