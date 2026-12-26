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
    <div className="mx-auto max-w-xl px-4 pt-8">
      <h1 className="text-[2.125rem] leading-[1.1] font-extrabold">{t('ask.title')}</h1>
      <p className="mt-2 mb-7 text-lg text-ink-soft">{t('ask.intro', { tenant: site.name })}</p>
      <PrivacyForm ticket={makeTicket((await requestHost()) ?? '')} />
    </div>
  )
}
