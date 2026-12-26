import { ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { PageTitle, PermissionDenied } from '@/components/ui/states'
import { t } from '@/lib/i18n'
import { staffPage } from '@/lib/server/access'
import { logout } from '@/lib/server/login'
import { getSite } from '@/lib/server/site'

export const metadata = { title: t('nav.menu') }

export default async function Profile({ params }: { params: Promise<{ site: string }> }) {
  const site = await getSite((await params).site)
  const staff = await staffPage(site)
  if (!staff) return <PermissionDenied />
  return (
    <>
      <PageTitle title={staff.membership.display_name} help={`${t(`role.${staff.membership.role}`)} · ${site.name}`} />
      {staff.membership.role === 'owner' && (
        <ul className="mb-6 divide-y divide-line border-y border-line">
          {[['/app/team', 'nav.team', 'menu.team'] as const, ['/app/settings/locations', 'nav.areas', 'menu.areas'] as const].map(([href, label, help]) => (
            <li key={href}>
              <Link href={href} className="flex min-h-16 items-center justify-between gap-4 py-3">
                <span className="leading-snug"><span className="block text-lg font-semibold">{t(label)}</span><span className="block text-ink-soft">{t(help)}</span></span>
                <ChevronRight className="shrink-0 text-ink-soft" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <form action={logout}><Button type="submit" variant="secondary">{t('profile.logout')}</Button></form>
    </>
  )
}
