import { Button } from '@/components/ui/button'
import { t } from '@/lib/i18n'

export default function Offline() {
  return (
    <main className="mx-auto max-w-md px-4 py-16">
      <h1 className="text-2xl font-bold">{t('offline.title')}</h1>
      <p className="mt-2 mb-5 text-ink-soft">{t('offline.help')}</p>
      {/* A plain link: the page must load again from the network. */}
      <Button asChild><a href="/app">{t('errorScreen.retry')}</a></Button>
    </main>
  )
}
