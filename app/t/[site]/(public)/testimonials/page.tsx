import { PageHead } from '@/components/public/page-head'
import { metaFor, openPage, type SitePageProps } from '@/lib/server/site-page'

export const generateMetadata = metaFor('testimonials', 'pages.testimonialsText')

export default async function Testimonials({ params }: SitePageProps) {
  const { t, site, info } = await openPage(params, 'testimonials')
  return (
    <>
      <PageHead title={t('pages.testimonials')} text={t('pages.testimonialsText', { tenant: site.name })} art="floor" />
      <div className="mx-auto max-w-7xl px-4 pt-12 lg:px-8 lg:pt-16">
        <ul className="gap-5 md:columns-2 xl:columns-3">
          {info.testimonials.map((x) => (
            <li key={x.id} className="mb-5 break-inside-avoid"><figure className="card rounded-xl p-6"><blockquote className="text-lg leading-relaxed whitespace-pre-line">{x.body}</blockquote><figcaption className="mt-4 border-t border-line pt-4"><span className="block font-bold">{x.title}</span>{x.place && <span className="block text-ink-soft">{x.place}</span>}</figcaption></figure></li>
          ))}
        </ul>
        <p className="mt-4 text-ink-soft">{t('pages.testimonialsNote', { tenant: site.name })}</p>
      </div>
    </>
  )
}
