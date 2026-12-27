import { PageHead } from '@/components/public/page-head'
import type { Metadata } from 'next'
import { PrivacyForm } from '@/components/privacy/request-form'
import { makeTicket } from '@/lib/server/human'
import { getT } from '@/lib/server/lang'
import { getSite, requestHost } from '@/lib/server/site'

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getT())('ask.title'), robots: { index: false } })

export default async function PrivacyRequest({ params }: { params: Promise<{ site: string }> }) {
  const t = await getT()
  const site = await getSite((await params).site)
  return (
    <>
      <PageHead title={t('ask.title')} text={t('ask.intro', { tenant: site.name })} />
      <div className="mx-auto max-w-xl px-4 pt-8 lg:pt-12">
      <PrivacyForm ticket={makeTicket((await requestHost()) ?? '')} />
      </div>
    </>
  )
}
