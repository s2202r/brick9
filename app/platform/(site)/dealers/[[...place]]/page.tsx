import { PageHead } from '@/components/public/page-head'
import { ChevronRight } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { DealerCard, DealerSearch, SearchHits, Verified } from '@/components/platform/dealers'
import { cardGrid, PlotCard } from '@/components/public/plot-card'
import { EmptyState } from '@/components/ui/states'
import { directoryHref, directoryPath, readDirectoryQuery, readPlacePath } from '@/lib/domain/directory'
import { PROPERTY_TYPES } from '@/lib/domain/types'
import { originOf } from '@/lib/server/env'
import { getT } from '@/lib/server/lang'
import { allowed, clientAddress } from '@/lib/server/limits'
import { platformAddress, platformName } from '@/lib/server/platform'
import { dealerDirectory, searchDealers } from '@/lib/server/public'
import { cn } from '@/lib/utils'

const PER_PAGE = 24
type Props = { params: Promise<{ place?: string[] }>; searchParams: Promise<Record<string, string | string[] | undefined>> }

async function read(params: Props['params']) {
  const path = readPlacePath((await params).place ?? [])
  const found = path && (await dealerDirectory(...path))
  if (!found) notFound()
  return found
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const [t, d, q] = [await getT(), await read(params), readDirectoryQuery(await searchParams)]
  const [here, main] = [d.path.at(-1), await platformAddress()]
  const empty = d.path.length !== d.shown.length || d.dealers.length === 0
  return {
    title: here ? t('dealers.titleIn', { place: t.place(here) }) : t('dealers.title'), description: t('dealers.findHelp'),
    ...(main && { alternates: { canonical: originOf(main) + directoryPath(d.path) } }),
    // Search results and places without a dealer are of no use to a search engine.
    ...((empty || q.q) && { robots: { index: false } }),
  }
}

export default async function Dealers({ params, searchParams }: Props) {
  const [t, d, raw, platform] = [await getT(), await read(params), await searchParams, await platformName()]
  const q = readDirectoryQuery(raw)
  const here = d.path.at(-1)
  const nobody = d.path.length !== d.shown.length
  const shownIn = d.shown.at(-1)
  const chip = (on: boolean) => cn('press inline-flex min-h-11 items-center gap-2 rounded-full border-2 px-4 font-semibold', on ? 'border-accent bg-accent-soft' : 'border-line bg-surface')
  const dealers = d.dealers.filter((x) => (!q.verified || x.checks.length > 0) && (!q.developer || x.role === 'developer'))
  const built = new Set(d.dealers.filter((x) => x.role === 'developer').map((x) => x.host))
  const inPlace = d.plots.filter((x) => (!q.verified || x.dealer.verified) && (!q.developer || built.has(x.dealer.host)))
  const types = PROPERTY_TYPES.filter((x) => inPlace.some((p) => p.type === x))
  const plots = inPlace.filter((x) => !q.type || x.type === q.type)
  const all = q.show === 'dealers' ? dealers.length : plots.length
  const pages = Math.max(1, Math.ceil(all / PER_PAGE))
  const from = (Math.min(q.page, pages) - 1) * PER_PAGE

  const searching = q.q.length > 0
  const hits = q.q.length >= 2 && (await allowed('dealer-search', await clientAddress(), 60, 600)) ? await searchDealers(q.q) : null

  return (
    <>
      <PageHead title={searching ? t('dealers.results', { q: q.q }) : here ? t('dealers.titleIn', { place: t.place(here) }) : t('dealers.title')} before={d.path.length > 0 && !searching && (
        <nav aria-label={t('dealers.places')} className="mb-3"><ol className="flex flex-wrap items-center gap-x-1 text-ink-soft">
          <li><Link href="/dealers" className="inline-flex min-h-11 items-center underline underline-offset-4">{t('dealers.everywhere')}</Link></li>
          {d.path.map((p, i) => <li key={p.level} className="flex items-center gap-1"><ChevronRight className="size-4" aria-hidden />{i === d.path.length - 1 ? <span aria-current="page" className="font-semibold text-ink">{t.place(p)}</span> : <Link href={directoryPath(d.path.slice(0, i + 1))} className="inline-flex min-h-11 items-center underline underline-offset-4">{t.place(p)}</Link>}</li>)}
        </ol></nav>
      )}><div className="mt-6 max-w-2xl text-ink"><DealerSearch t={t} value={q.q} /></div></PageHead>
      <div className="mx-auto max-w-7xl px-4 pt-6 lg:px-8">
      <p className="max-w-[72ch] text-ink-soft">{t('dealers.meaning', { platform })}</p>

      {searching ? (
        <div className="mt-8">{hits && hits.places.length + hits.dealers.length > 0 ? <SearchHits hits={hits} t={t} /> : <EmptyState title={t('dealers.noHits', { q: q.q })} help={t('dealers.noHitsHelp')} />}</div>
      ) : (
        <>
          {d.children.length > 0 && !nobody && (
            <section className="mt-8">
              <h2 className="mb-3 text-lg font-bold">{t(d.path.length === 0 ? 'dealers.pickState' : 'dealers.pickNext')}</h2>
              <ul className="flex flex-wrap gap-2">{d.children.map((c) => <li key={c.slug}><Link href={directoryHref([...d.path, c], { ...q, page: 1 })} className={chip(false)}>{t.place(c)}<span className="tnum text-ink-soft">{c.dealers}</span></Link></li>)}</ul>
            </section>
          )}
          {nobody && here && <p role="status" className="mt-8 rounded-md bg-warning-soft px-4 py-3 font-medium text-warning">{t('dealers.nobodyHere', { place: t.place(here) })}{shownIn && d.dealers.length > 0 && ` ${t('dealers.nearby', { place: t.place(shownIn) })}`}</p>}
          <div className="mt-8 mb-5 flex flex-wrap gap-2">
            <Link href={directoryHref(d.path, { ...q, show: 'dealers', type: null, page: 1 })} aria-current={q.show === 'dealers' ? 'true' : undefined} className={chip(q.show === 'dealers')}>{t('dealers.nav')}<span className="tnum">{dealers.length}</span></Link>
            <Link href={directoryHref(d.path, { ...q, show: 'properties', page: 1 })} aria-current={q.show === 'properties' ? 'true' : undefined} className={chip(q.show === 'properties')}>{t('dealers.properties')}<span className="tnum">{inPlace.length}</span></Link>
            <Link href={directoryHref(d.path, { ...q, verified: !q.verified, page: 1 })} aria-current={q.verified ? 'true' : undefined} className={chip(q.verified)}>{t('dealers.onlyVerified')}</Link>
            {(built.size > 0 || q.developer) && <Link href={directoryHref(d.path, { ...q, developer: !q.developer, page: 1 })} aria-current={q.developer ? 'true' : undefined} className={chip(q.developer)}>{t('dealers.developers')}</Link>}
          </div>
          {q.show === 'properties' && types.length > 1 && <ul className="mb-5 flex flex-wrap gap-2">{types.map((x) => <li key={x}><Link href={directoryHref(d.path, { ...q, type: q.type === x ? null : x, page: 1 })} aria-current={q.type === x ? 'true' : undefined} className={chip(q.type === x)}>{t(`type.${x}`)}</Link></li>)}</ul>}
          {all === 0 ? <EmptyState title={t(q.verified ? 'dealers.noVerified' : q.show === 'dealers' ? 'dealers.none' : 'dealers.noProperties')} help={t('dealers.noneHelp')} />
            : q.show === 'dealers' ? <ul className={cardGrid}>{dealers.slice(from, from + PER_PAGE).map((x) => <DealerCard key={x.host} dealer={x} t={t} platform={platform} />)}</ul>
              : <ul className={cardGrid}>{plots.slice(from, from + PER_PAGE).map((p) => <PlotCard key={p.id} plot={p} t={t} showCity dealer={{ name: p.dealer.name, origin: originOf(p.dealer.host), badge: p.dealer.verified && <Verified t={t} /> }} />)}</ul>}
          {pages > 1 && <nav aria-label={t('dealers.pages')} className="mt-8 flex flex-wrap gap-2">{Array.from({ length: pages }, (_, i) => i + 1).map((n) => <Link key={n} href={directoryHref(d.path, { ...q, page: n })} aria-current={n === Math.min(q.page, pages) ? 'page' : undefined} className={cn(chip(n === Math.min(q.page, pages)), 'tnum min-w-11 justify-center')}>{n}</Link>)}</nav>}
        </>
      )}
      <p className="mt-10 text-ink-soft">{t('dealers.join')} <Link href="/signup" className="inline-flex min-h-11 items-center font-medium text-accent-text underline underline-offset-4">{t('market.start')}</Link></p>
      </div>
    </>
  )
}
