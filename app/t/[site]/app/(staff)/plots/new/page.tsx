import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { EmptyState, PageTitle, PermissionDenied } from '@/components/ui/states'
import { t } from '@/lib/i18n'
import { staffPage } from '@/lib/server/access'
import { areaOptions } from '@/lib/server/plot-options'
import { getSite } from '@/lib/server/site'
import { PlotForm } from './plot-form'

export const metadata = { title: t('plots.add') }

export default async function NewPlot({ params }: { params: Promise<{ site: string }> }) {
  const site = await getSite((await params).site)
  const staff = await staffPage(site, ['owner', 'manager'])
  if (!staff) return <PermissionDenied />
  const areas = await areaOptions(staff)

  return (
    <>
      <PageTitle title={t('plots.add')} help={t('plots.draftHelp')} />
      {areas.length === 0
        ? <EmptyState title={t('plots.noAreas')} help={t('plots.noAreasHelp')} action={staff.membership.role === 'owner' && <Button asChild><Link href="/app/settings/locations">{t('nav.areas')}</Link></Button>} />
        : <PlotForm areas={areas} scenery={site.scenery} />}
    </>
  )
}
