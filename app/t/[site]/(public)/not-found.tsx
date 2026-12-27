import Link from 'next/link'
import { PageHead } from '@/components/public/page-head'
import { Button } from '@/components/ui/button'
import { getT } from '@/lib/server/lang'

export default async function NotFound() {
  const t = await getT()
  return <PageHead title={t('site.missing')} text={t('site.missingHelp')}><p className="mt-6"><Button asChild size="lg"><Link href="/plots">{t('site.backToPlots')}</Link></Button></p></PageHead>
}
