import { EnquiryForm } from '@/components/public/enquiry-form'
import { PageHead } from '@/components/public/page-head'
import { enquiryChoices, metaFor, openPage, type SitePageProps } from '@/lib/server/site-page'

export const generateMetadata = metaFor('post-property', 'pages.propertyText')

export default async function PostProperty({ params }: SitePageProps) {
  const page = await openPage(params, 'post-property')
  const { t, site } = page
  return (
    <>
      <PageHead title={t('pages.post-property')} text={t('pages.propertyText', { tenant: site.name })} />
      <div className="mx-auto max-w-7xl px-4 pt-8 lg:px-8 lg:pt-14"><EnquiryForm kind="property" tenant={site.name} {...await enquiryChoices(page)} /></div>
    </>
  )
}
