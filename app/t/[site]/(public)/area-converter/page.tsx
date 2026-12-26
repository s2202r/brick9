import { AreaConverter } from '@/components/public/area-converter'
import { PageHead } from '@/components/public/page-head'
import { metaFor, openPage, type SitePageProps } from '@/lib/server/site-page'

export const generateMetadata = metaFor('area-converter', 'pages.areaText')

export default async function Converter({ params }: SitePageProps) {
  const { t, info } = await openPage(params, 'area-converter')
  return (
    <>
      <PageHead title={t('pages.area-converter')} text={t('pages.areaText')} art="plot" />
      <div className="mx-auto max-w-3xl px-4 pt-10 lg:pt-14"><AreaConverter units={info.units.map((u) => ({ name: t.place(u), factor: u.factor }))} /><p className="mt-4 text-ink-soft">{t('pages.areaNote')}</p></div>
    </>
  )
}
