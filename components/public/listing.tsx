import { List, Map as MapIcon } from 'lucide-react'
import Link from 'next/link'
import { cardGrid, PlotCard } from '@/components/public/plot-card'
import { PlotMap } from '@/components/public/plot-map'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/states'
import { heroListings } from '@/lib/domain/hero'
import { GROUP_KEYS, inGroup, priceText, whatText } from '@/lib/domain/property'
import { areaPath, filterCount, filterQuery, layoutMap, plotPath, searchPlots, type Filters } from '@/lib/domain/search'
import type { Translate } from '@/lib/i18n'
import { livePlots, type SiteCity } from '@/lib/server/public'
import type { Site } from '@/lib/server/site'
import { cn } from '@/lib/utils'
import { PageHead } from './page-head'
import { FilterForm } from './filters'
import { FilterSheet } from './filter-sheet'

/** The list of plots: everywhere, in one city, or in one area. */
export async function Listing({ site, t, heading, path, filters: asked, city, area }: { site: Site; t: Translate; heading: string; path: string; filters: Filters; city: SiteCity | null; area?: SiteCity['areas'][number] }) {
  const all = await livePlots(site.tenantId)
  const scope = all.filter((p) => (!city || p.city.id === city.id) && (!area || p.area.id === area.id))
  const [lets, sells] = [scope.some((p) => p.forRent), scope.some((p) => !p.forRent)]
  // Where everything is to rent, a price is a rent without being asked.
  const f: Filters = { ...asked, rent: asked.rent ?? (lets && !sells ? true : null) }
  const found = searchPlots(scope, { ...f, city: null }, city?.unit?.factor ?? 1)
  // An area with nothing in it is not offered as a filter.
  const areas = area || !city ? [] : city.areas.filter((a) => scope.some((p) => p.area.id === a.id))
  const count = filterCount(asked)
  // Built once for each place it stands in: one shared element would give both copies the same field ids.
  const form = () => <FilterForm key={filterQuery(f)} f={f} city={city} action={path} areas={areas} groups={groups} beds={scope.some((p) => p.bedrooms)} t={t} />
  const map = f.view === 'map' && layoutMap(found)
  const groups = GROUP_KEYS.filter((g) => scope.some((p) => inGroup(p, g)))
  const tab = (view: 'list' | 'map', Icon: typeof List) => (
    <Link href={path + filterQuery({ ...f, view })} scroll={false} replace aria-current={f.view === view ? 'true' : undefined} className={cn('inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 font-semibold', f.view === view ? 'bg-ink text-ground' : 'text-ink')}><Icon className="size-5" aria-hidden />{t(`find.${view}`)}</Link>
  )
  return (
    <>
    <PageHead title={heading} town={{ items: heroListings('town', [], scope).map((p) => ({ key: p.id, type: p.type })), label: t('city.label'), pause: t('city.pause'), play: t('city.play') }} before={area && city && <p><Link href={`/${city.slug}`} className="inline-flex min-h-11 items-center font-medium underline underline-offset-4">{t.place(city)}</Link></p>} />
    <div className="mx-auto max-w-7xl px-4 lg:px-8">
      {scope.length === 0 ? <div className="mt-6"><EmptyState title={t('find.noneYet')} help={t('find.noneYetHelp')} action={site.contactPhone ? <Button asChild><a href={`tel:${site.contactPhone}`}>{t('home.call')}: {site.contactPhone}</a></Button> : undefined} /></div> : (
        <>
        {lets && sells && (
          <nav aria-label={t('offer.pick')} className="mt-5 inline-flex rounded-full border border-line bg-surface p-1">
            {([null, false, true] as const).map((x) => <Link key={String(x)} href={path + filterQuery({ ...f, rent: x, min: null, max: null })} scroll={false} aria-current={f.rent === x ? 'true' : undefined} className={cn('press inline-flex min-h-11 items-center rounded-full px-5 font-semibold', f.rent === x ? 'bg-ink text-ground' : 'text-ink')}>{t(x === null ? 'offer.both' : x ? 'offer.toRent' : 'offer.toBuy')}</Link>)}
          </nav>
        )}
        {groups.length > 1 && (
          <nav aria-label={t('find.type')} className="strip -mx-4 mt-5 gap-2 px-4 py-1 lg:mx-0 lg:flex-wrap lg:px-0">
            {[null, ...groups].map((g) => <Link key={g ?? 'all'} href={path + filterQuery({ ...f, type: g })} scroll={false} aria-current={f.type === g ? 'true' : undefined} className={cn('press inline-flex min-h-11 shrink-0 items-center rounded-full border px-4 font-semibold', f.type === g ? 'border-accent bg-accent text-on-accent' : 'border-line-strong/50 bg-surface')}>{t(g ? `group.${g}` : 'find.allTypes')}</Link>)}
          </nav>
        )}
        <div className="mt-5 lg:mt-8 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-7">
          <aside className="hidden self-start card rounded-xl p-5 lg:block" aria-label={t('find.filters')}>{form()}</aside>
          <div>
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <p role="status" className="tnum mr-auto text-lg font-semibold">{t('find.found', { n: found.length })}</p>
              <FilterSheet count={count}>{form()}</FilterSheet>
              <div className="flex rounded-full border border-line bg-surface">{tab('list', List)}{tab('map', MapIcon)}</div>
            </div>
            {found.length === 0
              ? <EmptyState title={t('find.none')} help={t('find.noneHelp')} action={<Button asChild variant="secondary"><Link href={path}>{t('find.clear')}</Link></Button>} />
              : map
                ? <PlotMap key={filterQuery(f)} groups={map.groups} widthM={map.widthM} tiles={map.tiles} plots={found.map((p) => ({ code: p.code, href: plotPath(p), price: priceText(p, t), size: whatText(p, t), area: t.place(p.area) }))} />
                : <><h2 className="sr-only">{t('find.list')}</h2><ul className={cn(cardGrid, 'lg:grid-cols-2 lg:gap-5 xl:grid-cols-3')}>{found.map((p, i) => <PlotCard key={p.id} plot={p} t={t} showCity={!city} eager={i < 2} />)}</ul></>}
            {count > 0 && found.length > 0 && <p className="mt-5"><Link href={path} className="inline-flex min-h-11 items-center font-semibold text-accent-text underline underline-offset-4">{t('find.clear')}</Link></p>}
          </div>
        </div>
        </>
      )}
      {!area && city && areas.length > 1 && (
        <nav aria-label={t('home.areas')} className="mt-12">
          <h2 className="text-2xl font-bold">{t('home.areas')}</h2>
          <ul className="mt-2 flex flex-wrap gap-x-6">{areas.map((a) => <li key={a.id}><Link href={areaPath(city, a)} className="inline-flex min-h-11 items-center font-medium text-accent-text underline underline-offset-4">{t.place(a)}</Link></li>)}</ul>
        </nav>
      )}
    </div>
    </>
  )
}
