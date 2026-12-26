import { getT } from '@/lib/server/lang'

export const metadata = { title: 'Site not found' }

export default async function SiteNotFound() {
  const t = await getT()
  return (
    <main className="mx-auto max-w-md px-4 py-24">
      <h1 className="text-3xl font-bold">{t('notFound.site')}</h1>
      <p className="mt-2 text-ink-soft">{t('notFound.siteHelp')}</p>
    </main>
  )
}
