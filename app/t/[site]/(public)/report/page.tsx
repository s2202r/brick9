import type { Metadata } from 'next'
import { ReportForm } from '@/components/privacy/report-form'
import { makeTicket } from '@/lib/server/human'
import { getT } from '@/lib/server/lang'
import { getSite, requestHost } from '@/lib/server/site'

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getT())('report.title'), robots: { index: false } })

export default async function Report({ params, searchParams }: { params: Promise<{ site: string }>; searchParams: Promise<{ plot?: string }> }) {
  const t = await getT()
  await getSite((await params).site)
  const { plot } = await searchParams
  const code = typeof plot === 'string' && /^p-\d{1,9}$/.test(plot) ? plot : ''
  return (
    <div className="mx-auto max-w-xl px-4 pt-8">
      <h1 className="text-[1.625rem] leading-[1.1] font-extrabold">{t('report.title')}{code && ` · ${code.toUpperCase()}`}</h1>
      <p className="mt-2 mb-7 text-lg text-ink-soft">{t('report.intro')}</p>
      <ReportForm plot={code} ticket={makeTicket((await requestHost()) ?? '')} />
    </div>
  )
}
