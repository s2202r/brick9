import { PageHead } from '@/components/public/page-head'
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
    <>
      <PageHead title={t('report.title') + (code && ` · ${code.toUpperCase()}`)} text={t('report.intro')} />
      <div className="mx-auto max-w-xl px-4 pt-8 lg:pt-12">
      <ReportForm plot={code} ticket={makeTicket((await requestHost()) ?? '')} />
      </div>
    </>
  )
}
