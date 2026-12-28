import { PageHead } from '@/components/public/page-head'
import { RatingLine, ReviewCard } from '@/components/public/stars'
import { metaFor, openPage, type SitePageProps } from '@/lib/server/site-page'

export const generateMetadata = metaFor('testimonials', 'pages.testimonialsText')

export default async function Testimonials({ params }: SitePageProps) {
  const { t, site, info } = await openPage(params, 'testimonials')
  return (
    <>
      <PageHead title={t('pages.testimonials')} text={t('pages.testimonialsText', { tenant: site.name })} />
      <div className="mx-auto max-w-7xl px-4 pt-12 lg:px-8 lg:pt-16">
        {info.reviews.length > 0 && (
          <section className="mb-14">
            <h2 className="text-3xl font-extrabold">{t('review.title')}</h2>
            <RatingLine rating={info.rating} t={t} className="mt-2 text-lg" />
            <p className="mt-1 max-w-[62ch] text-ink-soft">{t('review.who', { tenant: site.name })}</p>
            <ul className="mt-6 gap-5 md:columns-2 xl:columns-3">{info.reviews.map((r) => <li key={r.id} className="mb-5 break-inside-avoid"><ReviewCard review={r} t={t} tenant={site.name} /></li>)}</ul>
          </section>
        )}
        {info.testimonials.length > 0 && info.pages.includes('testimonials') && <><ul className="gap-5 md:columns-2 xl:columns-3">
          {info.testimonials.map((x) => (
            <li key={x.id} className="mb-5 break-inside-avoid"><figure className="card rounded-xl p-6"><blockquote className="text-lg leading-relaxed whitespace-pre-line">{x.body}</blockquote><figcaption className="mt-4 border-t border-line pt-4"><span className="block font-bold">{x.title}</span>{x.place && <span className="block text-ink-soft">{x.place}</span>}</figcaption></figure></li>
          ))}
        </ul>
        <p className="mt-4 text-ink-soft">{t('pages.testimonialsNote', { tenant: site.name })}</p></>}
      </div>
    </>
  )
}
