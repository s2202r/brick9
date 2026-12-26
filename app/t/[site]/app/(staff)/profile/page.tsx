import { Button } from '@/components/ui/button'
import { PageTitle, PermissionDenied } from '@/components/ui/states'
import { t } from '@/lib/i18n'
import { staffPage } from '@/lib/server/access'
import { logout } from '@/lib/server/login'
import { getSite } from '@/lib/server/site'

export const metadata = { title: t('nav.profile') }

export default async function Profile({ params }: { params: Promise<{ site: string }> }) {
  const site = await getSite((await params).site)
  const staff = await staffPage(site)
  if (!staff) return <PermissionDenied />
  return (
    <>
      <PageTitle title={staff.membership.display_name} help={`${t(`role.${staff.membership.role}`)} · ${site.name}`} />
      <form action={logout}><Button type="submit" variant="secondary">{t('profile.logout')}</Button></form>
    </>
  )
}
