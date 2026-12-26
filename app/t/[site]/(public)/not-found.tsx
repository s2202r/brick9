import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { getT } from '@/lib/server/lang'

export default async function NotFound() {
  const t = await getT()
  return (
    <div className="mx-auto max-w-xl px-4 py-20">
      <h1 className="text-[1.625rem] leading-[1.1] font-extrabold">{t('site.missing')}</h1>
      <p className="mt-2 text-ink-soft">{t('site.missingHelp')}</p>
      <Button asChild size="lg" className="mt-6"><Link href="/plots">{t('site.backToPlots')}</Link></Button>
    </div>
  )
}
