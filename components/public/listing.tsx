import { List, Map as MapIcon } from 'lucide-react'
import Link from 'next/link'
import { cardGrid, PlotCard, sizeText } from '@/components/public/plot-card'
import { PlotMap } from '@/components/public/plot-map'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/states'
import { formatPriceShort } from '@/lib/domain/money'
import { areaPath, filterCount, filterQuery, layoutMap, plotPath, searchPlots, type Filters } from '@/lib/domain/search'
import type { Translate } from '@/lib/i18n'
import { livePlots, type SiteCity } from '@/lib/server/public'
import type { Site } from '@/lib/server/site'
import { cn } from '@/lib/utils'
import { FilterForm } from './filters'
import { FilterSheet } from './filter-sheet'

/** The list of plots: everywhere, in one city, or in one area. */
export async function Listing({ site, t, heading, path, filters: f, city, area }: { site: Site; t: Translate; heading: string; path: string; filters: Filters; city: SiteCity | null; area?: SiteCity['areas'][number] }) {
  const all = await livePlots(site.tenantId)
  const scope = all.filter((p) => (!city || p.city.id === city.id) && (!area || p.area.id === area.id))
  const found = searchPlots(scope, { ...f, city: null }, city?.unit?.factor ?? 1)
  // An area with nothing in it is not offered as a filter.
  const areas = area || !city ? [] : city.areas.filter((a) => scope.some((p) => p.area.id === a.id))
  const count = filterCount(f)
  // Built once for each place it stands in: one shared element would give both copies the same field ids.
  const form = () => <FilterForm key={filterQuery(f)} f={f} city={city} action={path} areas={areas} t={t} />
  const map = f.view === 'map' && layoutMap(found)
  const words = { lakh: t('unit.lakh'), crore: t('unit.crore') }
  const tab = (view: 'list' | 'map', Icon: typeof List) => (
    <Link href={path + filterQuery({ ...f, view })} scroll={false} replace aria-current={f.view === view ? 'true' : undefined} className={cn('inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 font-semibold', f.view === view ? 'bg-ink text-ground' : 'text-ink')}><Icon className="size-5" aria-hidden />{t(`find.${view}`)}</Link>
  )
  return (
    <div className="mx-auto max-w-6xl px-4 pt-7 lg:px-8 lg:pt-10">
      {area && city && <p><Link href={`/${city.slug}`} className="inline-flex min-h-11 items-center font-medium text-accent-text underline underline-offset-4">{t.place(city)}</Link></p>}
      <h1 className="text-[2.125rem] leading-[1.1] font-extrabold lg:text-5xl">{heading}</h1>
      {scope.length === 0 ? <div className="mt-6"><EmptyState title={t('find.noneYet')} help={t('find.noneYetHelp')} action={site.contactPhone ? <Button asChild><a href={`tel:${site.contactPhone}`}>{t('home.call')}: {site.contactPhone}</a></Button> : undefined} /></div> : (
        <div className="mt-5 lg:grid lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-10">
          <aside className="hidden lg:block" aria-label={t('find.filters')}>{form()}</aside>
          <div>
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <p role="status" className="tnum mr-auto text-lg font-semibold">{t('find.found', { n: found.length })}</p>
              <FilterSheet count={count}>{form()}</FilterSheet>
              <div className="flex rounded-full border border-line bg-surface">{tab('list', List)}{tab('map', MapIcon)}</div>
            </div>
            {found.length === 0
              ? <EmptyState title={t('find.none')} help={t('find.noneHelp')} action={<Button asChild variant="secondary"><Link href={path}>{t('find.clear')}</Link></Button>} />
              : map
                ? <PlotMap key={filterQuery(f)} groups={map.groups} widthM={map.widthM} plots={found.map((p) => ({ code: p.code, href: plotPath(p), price: formatPriceShort(p.pricePaise, words), size: sizeText(p, t), area: t.place(p.area) }))} />
                : <><h2 className="sr-only">{t('find.list')}</h2><ul className={cn(cardGrid, 'lg:grid-cols-2')}>{found.map((p, i) => <PlotCard key={p.id} plot={p} t={t} showCity={!city} eager={i < 2} />)}</ul></>}
            {count > 0 && found.length > 0 && <p className="mt-5"><Link href={path} className="inline-flex min-h-11 items-center font-semibold text-accent-text underline underline-offset-4">{t('find.clear')}</Link></p>}
          </div>
        </div>
      )}
      {!area && city && areas.length > 1 && (
        <nav aria-label={t('home.areas')} className="mt-12">
          <h2 className="text-2xl font-bold">{t('home.areas')}</h2>
          <ul className="mt-2 flex flex-wrap gap-x-6">{areas.map((a) => <li key={a.id}><Link href={areaPath(city, a)} className="inline-flex min-h-11 items-center font-medium text-accent-text underline underline-offset-4">{t.place(a)}</Link></li>)}</ul>
        </nav>
      )}
    </div>
  )
}
