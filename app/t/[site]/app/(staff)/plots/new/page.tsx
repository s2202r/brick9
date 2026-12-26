import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { EmptyState, PageTitle, PermissionDenied } from '@/components/ui/states'
import { getT, pageTitle } from '@/lib/server/lang'
import { staffPage } from '@/lib/server/access'
import { areaOptions, projectOptions } from '@/lib/server/plot-options'
import { getSite } from '@/lib/server/site'
import { PlotForm } from './plot-form'

export const generateMetadata = pageTitle('plots.add')

export default async function NewPlot({ params, searchParams }: { params: Promise<{ site: string }>; searchParams: Promise<{ project?: string }> }) {
  const t = await getT()
  const site = await getSite((await params).site)
  const staff = await staffPage(site)
  if (!staff) return <PermissionDenied />
  const [areas, projects] = await Promise.all([areaOptions(staff), projectOptions(staff)])

  return (
    <>
      <PageTitle title={t('plots.add')} help={t(staff.membership.role === 'agent' ? 'plots.agentDraft' : 'plots.draftHelp')} />
      {areas.length === 0
        ? <EmptyState title={t('plots.noAreas')} help={t('plots.noAreasHelp')} action={staff.membership.role === 'owner' && <Button asChild><Link href="/app/settings/locations">{t('nav.areas')}</Link></Button>} />
        : <PlotForm areas={areas} projects={projects} within={(await searchParams).project} />}
    </>
  )
}
