import { EmiCalculator } from '@/components/public/emi-calculator'
import { PageHead } from '@/components/public/page-head'
import { metaFor, openPage, type SitePageProps } from '@/lib/server/site-page'

export const generateMetadata = metaFor('emi-calculator', 'pages.emiText')

export default async function Emi({ params }: SitePageProps) {
  const { t } = await openPage(params, 'emi-calculator')
  return (
    <>
      <PageHead title={t('pages.emi-calculator')} text={t('pages.emiText')} art="apartment" />
      <div className="mx-auto max-w-5xl px-4 pt-10 lg:px-8 lg:pt-14"><EmiCalculator /><p className="mt-4 text-ink-soft">{t('pages.emiNote')}</p></div>
    </>
  )
}
