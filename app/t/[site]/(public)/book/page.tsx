import type { Metadata } from 'next'
import Link from 'next/link'
import { BookForm } from '@/components/public/book-form'
import { trayPlot } from '@/components/public/plot-card'
import { RuleNotes } from '@/components/public/rules'
import { RemoveFromVisit, TraySync } from '@/components/public/tray-sync'
import { PropertyPicture } from '@/components/public/property-picture'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/states'
import { priceText, whatText } from '@/lib/domain/property'
import { plotPath } from '@/lib/domain/search'
import { bookingLines, chosenPlots, rulesFor, sealOf } from '@/lib/server/booking'
import { makeTicket } from '@/lib/server/human'
import { getT } from '@/lib/server/lang'
import { openSlots } from '@/lib/server/public'
import { getSite, requestHost } from '@/lib/server/site'

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getT())('tray.book'), robots: { index: false, follow: false } })

export default async function Book({ params, searchParams }: { params: Promise<{ site: string }>; searchParams: Promise<{ plots?: string }> }) {
  const t = await getT()
  const site = await getSite((await params).site)
  const asked = (await searchParams).plots
  const wanted = typeof asked === 'string' ? asked : ''
  const plots = await chosenPlots(site.tenantId, wanted)
  const codes = plots.map((p) => p.code)
  const lost = wanted.split(',').filter(Boolean).length > plots.length
  const call = site.contactPhone && <Button asChild size="lg"><a href={`tel:${site.contactPhone}`}>{t('home.call')}: {site.contactPhone}</a></Button>
  const shell = (children: React.ReactNode) => <div className="mx-auto max-w-xl px-4 pt-7"><h1 className="mb-5 text-[2.125rem] leading-[1.1] font-extrabold lg:text-5xl">{t('tray.book')}</h1>{children}</div>
  const note = (text: string) => <p role="status" className="mb-4 rounded-md bg-warning-soft px-4 py-3 font-medium text-warning">{text}</p>

  if (plots.length === 0) return shell(<>{lost && note(t('book.lost'))}{wanted && <TraySync plots={[]} />}<EmptyState title={t('tray.empty')} help={t('book.emptyHelp')} action={<Button asChild><Link href="/plots">{t('site.backToPlots')}</Link></Button>} /></>)
  const { slots, buyerBps } = await openSlots(site.tenantId)
  const chosen = (
    <>
      {lost && note(t('book.lost'))}
      <TraySync plots={plots.map(trayPlot)} />
      <ul className={plots.length < 3 ? 'panel mb-2' : 'panel mb-8'}>
        {plots.map((p) => (
          <li key={p.id} className="flex items-center gap-4 py-3">
            <span className="relative h-18 w-24 shrink-0 overflow-hidden rounded-md"><PropertyPicture plot={{ ...p, photo: p.photos[0] ?? null }} sizes="6rem" /></span>
            <Link href={plotPath(p)} className="min-w-0 flex-1 leading-snug"><span className="tnum block text-lg font-bold">{priceText(p, t)}</span><span className="tnum block text-ink-soft">{whatText(p, t)}, {t.place(p.area)}</span></Link>
            <RemoveFromVisit plot={p.code} rest={codes.filter((c) => c !== p.code)} />
          </li>
        ))}
      </ul>
      {plots.length < 3 && <p className="mb-8"><Link href={`/${plots[0]!.city.slug}`} className="inline-flex min-h-11 items-center font-semibold text-accent-text underline underline-offset-4">{t('book.addMore')}</Link></p>}
    </>
  )
  if (site.kind !== 'custom') return shell(<>{chosen}{note(t('error.booking_closed'))}</>)
  if (!slots.some((s) => !s.full)) return shell(<>{chosen}<EmptyState title={t('book.noTimes')} help={t('book.noTimesHelp')} action={call || undefined} /></>)

  const states = [...new Map(plots.map((p) => [p.state.id, p.state])).values()]
  const notes = (inside: boolean | null) => {
    // Several plots may share one rule; it is said once, unless a plot is over its limit.
    const seen = new Set<string>()
    return rulesFor(plots, inside).map(({ result, plot }) => {
      const key = result.status === 'rules' ? result.rules.map((r) => `${r.id}${r.exceeds}`).join() : `${plot.state.id}:${result.status}`
      if (seen.has(key)) return null
      seen.add(key)
      return <div key={plot.id} className="mt-2"><RuleNotes result={result} state={t.place(plot.state)} t={t} /></div>
    })
  }
  const lines = bookingLines(plots, buyerBps, site, t)
  return shell(
    <>
      {chosen}
      <BookForm key={codes.join()} plots={plots.map((p) => p.id)} slots={slots} lines={lines} seal={sealOf(site.tenantId, lines)} consent={t('buyer.consent', { tenant: site.name })} tenant={site.name}
        ticket={makeTicket((await requestHost()) ?? '')} state={states.length === 1 ? t.place(states[0]!) : null} ruleNotes={{ ifUnknown: notes(null), ifInside: notes(true) }} />
    </>,
  )
}
