import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { t } from '@/lib/i18n'

export default function NotFound() {
  return (
    <div className="py-10">
      <h1 className="text-2xl font-bold">{t('notFound.item')}</h1>
      <p className="mt-2 mb-5 text-ink-soft">{t('notFound.itemHelp')}</p>
      <Button asChild variant="secondary"><Link href="/app">{t('nav.today')}</Link></Button>
    </div>
  )
}
