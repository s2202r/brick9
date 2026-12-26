import { Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PageTitle, PermissionDenied } from '@/components/ui/states'
import { staffPage } from '@/lib/server/access'
import { getT, pageTitle } from '@/lib/server/lang'
import { getSite } from '@/lib/server/site'

export const generateMetadata = pageTitle('nav.export')

export default async function Export({ params }: { params: Promise<{ site: string }> }) {
  const t = await getT()
  const site = await getSite((await params).site)
  if (!(await staffPage(site, ['owner']))) return <PermissionDenied />
  return (
    <>
      <PageTitle title={t('nav.export')} help={t('export.help')} />
      <ul className="mb-6 list-disc space-y-2 pl-6 text-lg">{(['export.1', 'export.2', 'export.3'] as const).map((k) => <li key={k}>{t(k)}</li>)}</ul>
      <Button asChild size="lg" block><a href="/app/export/file" download><Download aria-hidden />{t('export.get')}</a></Button>
      <p className="mt-4 rounded-md bg-warning-soft px-4 py-3 font-medium text-warning">{t('export.care')}</p>
    </>
  )
}
