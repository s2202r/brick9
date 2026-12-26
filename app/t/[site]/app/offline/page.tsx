import { Button } from '@/components/ui/button'
import { getT } from '@/lib/server/lang'

export default async function Offline() {
  const t = await getT()
  return (
    <main className="mx-auto max-w-md px-4 py-16">
      <h1 className="text-2xl font-bold">{t('offline.title')}</h1>
      <p className="mt-2 mb-5 text-ink-soft">{t('offline.help')}</p>
      {/* A plain link: the page must load again from the network. */}
      <Button asChild><a href="/app">{t('errorScreen.retry')}</a></Button>
    </main>
  )
}
