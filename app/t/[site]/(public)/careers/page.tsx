import { MapPin } from 'lucide-react'
import { EnquiryForm } from '@/components/public/enquiry-form'
import { PageHead } from '@/components/public/page-head'
import { Button } from '@/components/ui/button'
import { Sheet } from '@/components/ui/sheet'
import { enquiryChoices, metaFor, openPage, type SitePageProps } from '@/lib/server/site-page'

export const generateMetadata = metaFor('careers', 'pages.careersText')

export default async function Careers({ params }: SitePageProps) {
  const page = await openPage(params, 'careers')
  const { t, site, info } = page
  const { ticket } = await enquiryChoices(page)
  return (
    <>
      <PageHead title={t('pages.careers')} text={t('pages.careersText', { tenant: site.name })} art="office" />
      <ul className="mx-auto grid max-w-7xl gap-5 px-4 pt-12 md:grid-cols-2 lg:px-8 lg:pt-16">
        {info.jobs.map((j) => (
          <li key={j.id} className="card flex flex-col rounded-xl p-6">
            <h2 className="wide text-2xl leading-tight font-extrabold">{j.title}</h2>
            {j.place && <p className="mt-2 flex items-center gap-1.5 text-ink-soft"><MapPin className="size-5 shrink-0" aria-hidden />{j.place}</p>}
            <p className="mt-3 mb-6 flex-1 whitespace-pre-line">{j.body}</p>
            <Sheet title={j.title} trigger={<Button aria-label={`${t('pages.apply')}: ${j.title}`}>{t('pages.apply')}</Button>}><EnquiryForm kind="job" job={j.id} ticket={ticket} tenant={site.name} /></Sheet>
          </li>
        ))}
      </ul>
    </>
  )
}
