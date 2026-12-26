import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getT } from '@/lib/server/lang'
import { getSite } from '@/lib/server/site'

/** What visitors see while the platform has suspended a broker. proxy.ts sends them here. */
export default async function Closed({ params }: { params: Promise<{ site: string }> }) {
  const t = await getT()
  const site = await getSite((await params).site)
  if (site.status !== 'suspended') notFound()
  return (
    <main className="mx-auto max-w-md px-4 py-20">
      <p className="wide text-xl font-extrabold">{site.name}</p>
      <h1 className="mt-4 text-[2.375rem] leading-[1.05] font-extrabold">{t('site.closed')}</h1>
      <p className="mt-3 text-lg text-ink-soft">{t('site.closedHelp')}</p>
      <p className="mt-6"><Link href="/privacy/request" className="inline-flex min-h-11 items-center font-medium text-accent-text underline underline-offset-4">{t('ask.open')}</Link></p>
    </main>
  )
}
