import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { EmptyState, PageTitle, PermissionDenied } from '@/components/ui/states'
import { t } from '@/lib/i18n'
import { staffPage } from '@/lib/server/access'
import { getSite } from '@/lib/server/site'

export default async function Today({ params }: { params: Promise<{ site: string }> }) {
  const staff = await staffPage(await getSite((await params).site))
  if (!staff) return <PermissionDenied />
  const canAdd = staff.membership.role !== 'agent'
  return (
    <>
      <PageTitle title={t('today.title')} help={t('today.greeting', { name: staff.membership.display_name })} />
      <EmptyState
        title={t('today.empty')}
        help={t(canAdd ? 'today.emptyOwner' : 'today.emptyAgent')}
        action={canAdd && <Button asChild><Link href="/app/plots/new">{t('plots.add')}</Link></Button>}
      />
    </>
  )
}
