import { EnquiryForm } from '@/components/public/enquiry-form'
import { PageHead } from '@/components/public/page-head'
import { enquiryChoices, metaFor, openPage, type SitePageProps } from '@/lib/server/site-page'

export const generateMetadata = metaFor('post-requirement', 'pages.requirementText')

export default async function PostRequirement({ params }: SitePageProps) {
  const page = await openPage(params, 'post-requirement')
  const { t, site } = page
  return (
    <>
      <PageHead title={t('pages.post-requirement')} text={t('pages.requirementText', { tenant: site.name })} />
      <div className="mx-auto max-w-7xl px-4 pt-8 lg:px-8 lg:pt-14"><EnquiryForm kind="requirement" tenant={site.name} {...await enquiryChoices(page)} /></div>
    </>
  )
}
