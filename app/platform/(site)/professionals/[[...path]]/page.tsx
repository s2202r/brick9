import { ChevronRight, ExternalLink, Search } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ProfessionalCard, Verified } from '@/components/platform/dealers'
import { StartLink } from '@/components/platform/start-link'
import { PageHead } from '@/components/public/page-head'
import { cardGrid } from '@/components/public/plot-card'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/states'
import { proPath, readProPath } from '@/lib/domain/trades'
import { originOf } from '@/lib/server/env'
import { getT } from '@/lib/server/lang'
import { allowed, clientAddress } from '@/lib/server/limits'
import { platformAddress, platformName } from '@/lib/server/platform'
import { professionalDirectory, searchProfessionals } from '@/lib/server/public'
import { cn } from '@/lib/utils'

const PER_PAGE = 24
type Props = { params: Promise<{ path?: string[] }>; searchParams: Promise<Record<string, string | string[] | undefined>> }

async function read(params: Props['params']) {
  const at = readProPath((await params).path ?? [])
  const found = at && (await professionalDirectory(at.trade, ...at.path))
  if (!found) notFound()
  return found
}
type Found = Awaited<ReturnType<typeof read>>
type T = Awaited<ReturnType<typeof getT>>
const titleOf = (d: Found, t: T) => { const here = d.path.at(-1); const what = d.trade ? t.place(d.trade) : t('pros.title'); return here ? t('pros.titleIn', { trade: what, place: t.place(here) }) : what }
const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : '')

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const [t, d, main, raw] = [await getT(), await read(params), await platformAddress(), await searchParams]
  const empty = d.path.length !== d.shown.length || d.people.length === 0
  return { title: titleOf(d, t), description: t('pros.help'), ...(main && { alternates: { canonical: originOf(main) + proPath(d.trade?.slug ?? null, d.path) } }), ...((empty || one(raw.q)) && { robots: { index: false } }) }
}

export default async function Professionals({ params, searchParams }: Props) {
  const [t, d, raw, platform] = [await getT(), await read(params), await searchParams, await platformName()]
  const [slug, here, shownIn] = [d.trade?.slug ?? null, d.path.at(-1), d.shown.at(-1)]
  const [q, verified] = [one(raw.q).trim().slice(0, 60), one(raw.verified) === '1']
  const nobody = d.path.length !== d.shown.length
  const people = d.people.filter((x) => !verified || x.checks.length > 0)
  const pages = Math.max(1, Math.ceil(people.length / PER_PAGE))
  const page = Math.min(pages, /^[1-9]\d{0,2}$/.test(one(raw.page)) ? Number(one(raw.page)) : 1)
  const href = (path: { slug: string }[], trade = slug, more: { page?: number; verified?: boolean } = { verified }) => { const x = new URLSearchParams(); if (more.verified) x.set('verified', '1'); if (more.page && more.page > 1) x.set('page', String(more.page)); return proPath(trade, path) + (x.size > 0 ? `?${x}` : '') }
  const chip = (on: boolean) => cn('press inline-flex min-h-11 items-center gap-2 rounded-full border-2 px-4 font-semibold', on ? 'border-accent bg-accent-soft' : 'border-line bg-surface')
  const hits = q.length >= 2 && (await allowed('dealer-search', await clientAddress(), 60, 600)) ? await searchProfessionals(q, slug) : null
  const crumb = 'inline-flex min-h-11 items-center underline underline-offset-4'
  return (
    <>
      <PageHead title={q ? t('dealers.results', { q }) : titleOf(d, t)} text={q || d.path.length > 0 ? undefined : t('pros.help')} before={(d.path.length > 0 || d.trade) && !q && (
        <nav aria-label={t('dealers.places')} className="mb-3"><ol className="flex flex-wrap items-center gap-x-1 text-ink-soft">
          <li><Link href="/professionals" className={crumb}>{t('pros.nav')}</Link></li>
          {d.trade && <li className="flex items-center gap-1"><ChevronRight className="size-4" aria-hidden />{d.path.length === 0 ? <span aria-current="page" className="font-semibold text-ink">{t.place(d.trade)}</span> : <Link href={href([])} className={crumb}>{t.place(d.trade)}</Link>}</li>}
          {d.path.map((p, i) => <li key={p.level} className="flex items-center gap-1"><ChevronRight className="size-4" aria-hidden />{i === d.path.length - 1 ? <span aria-current="page" className="font-semibold text-ink">{t.place(p)}</span> : <Link href={href(d.path.slice(0, i + 1))} className={crumb}>{t.place(p)}</Link>}</li>)}
        </ol></nav>
      )}>
        <form action={proPath(slug, [])} role="search" className="mt-6 flex max-w-2xl flex-col gap-3 text-ink sm:flex-row">
          <label className="relative flex-1"><span className="sr-only">{t('pros.searchLabel')}</span><Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-ink-soft" aria-hidden />
            <input name="q" type="search" required minLength={2} maxLength={60} defaultValue={q} placeholder={t('pros.searchLabel')} autoComplete="off" className="min-h-13 w-full rounded-md border border-line-strong bg-surface pr-4 pl-12 text-lg" /></label>
          <Button type="submit" size="lg">{t('dealers.search')}</Button>
        </form>
      </PageHead>
      <div className="mx-auto max-w-7xl px-4 pt-6 lg:px-8">
        <p className="max-w-[72ch] text-ink-soft">{t('pros.meaning', { platform })}</p>
        <section className="mt-8">
          <h2 className="mb-3 text-lg font-bold">{t('pros.pick')}</h2>
          <ul className="flex flex-wrap gap-2">
            <li><Link href={href(d.path, null)} aria-current={!slug ? 'true' : undefined} className={chip(!slug)}>{t('pros.all')}</Link></li>
            {d.trades.map((x) => <li key={x.slug}><Link href={href(d.path, x.slug)} aria-current={x.slug === slug ? 'true' : undefined} className={chip(x.slug === slug)}>{t.place(x)}{x.n > 0 && <span className="tnum text-ink-soft">{x.n}</span>}</Link></li>)}
          </ul>
        </section>
        {q ? (
          <div className="mt-8 space-y-8">
            {(!hits || hits.places.length + hits.people.length === 0) && <EmptyState title={t('dealers.noHits', { q })} help={t('pros.noHitsHelp')} />}
            {hits && hits.people.length > 0 && <section><h2 className="mb-3 text-xl font-bold">{t('pros.nav')}</h2><ul className="panel">{hits.people.map((x) => <li key={x.host}><a href={originOf(x.host)} className="flex min-h-16 items-center gap-3 py-3 text-lg font-semibold"><span className="min-w-0 flex-1 wrap-anywhere">{x.name}</span>{x.verified && <Verified t={t} />}<ExternalLink className="size-5 shrink-0 text-ink-soft" aria-hidden /></a></li>)}</ul></section>}
            {hits && hits.places.length > 0 && <section><h2 className="mb-3 text-xl font-bold">{t('dealers.places')}</h2><ul className="panel">{hits.places.map((p) => <li key={proPath(slug, p.path)}><Link href={proPath(slug, p.path)} className="flex min-h-16 items-center gap-4 py-3 leading-snug"><span className="min-w-0 flex-1"><span className="block text-lg font-semibold">{t.place(p.path.at(-1)!)}</span><span className="block text-ink-soft">{t(`dealers.level.${p.path.at(-1)!.level}`)}{p.path.length > 1 && ` · ${p.path.slice(0, -1).reverse().map((x) => t.place(x)).join(', ')}`}</span></span><span className="tnum text-ink-soft">{t('pros.count', { n: p.dealers })}</span><ChevronRight className="shrink-0 text-ink-soft" aria-hidden /></Link></li>)}</ul></section>}
          </div>
        ) : (
          <>
            {d.children.length > 0 && !nobody && (
              <section className="mt-8"><h2 className="mb-3 text-lg font-bold">{t(d.path.length === 0 ? 'dealers.pickState' : 'dealers.pickNext')}</h2>
                <ul className="flex flex-wrap gap-2">{d.children.map((c) => <li key={c.slug}><Link href={href([...d.path, c])} className={chip(false)}>{t.place(c)}<span className="tnum text-ink-soft">{c.n}</span></Link></li>)}</ul></section>
            )}
            {nobody && here && <p role="status" className="mt-8 rounded-md bg-warning-soft px-4 py-3 font-medium text-warning">{t('pros.nobodyHere', { place: t.place(here) })}{shownIn && d.people.length > 0 && ` ${t('dealers.nearby', { place: t.place(shownIn) })}`}</p>}
            {d.people.some((x) => x.checks.length > 0) && <p className="mt-8"><Link href={href(d.path, slug, { verified: !verified })} aria-current={verified ? 'true' : undefined} className={chip(verified)}>{t('pros.onlyVerified')}</Link></p>}
            <div className="mt-6">{people.length === 0 ? <EmptyState title={t('pros.none')} help={t('pros.noneHelp')} /> : <ul className={cardGrid}>{people.slice((page - 1) * PER_PAGE, page * PER_PAGE).map((x) => <ProfessionalCard key={x.host} person={x} t={t} platform={platform} />)}</ul>}</div>
            {pages > 1 && <nav aria-label={t('dealers.pages')} className="mt-8 flex flex-wrap gap-2">{Array.from({ length: pages }, (_, i) => i + 1).map((n) => <Link key={n} href={href(d.path, slug, { verified, page: n })} aria-current={n === page ? 'page' : undefined} className={cn(chip(n === page), 'tnum min-w-11 justify-center')}>{n}</Link>)}</nav>}
          </>
        )}
        <p className="mt-10 text-ink-soft">{t('pros.join')} <StartLink kind="service" className="inline-flex min-h-11 items-center font-medium text-accent-text underline underline-offset-4">{t('market.start')}</StartLink></p>
      </div>
    </>
  )
}
