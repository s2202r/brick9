import Link from 'next/link'
import { QuoteChip } from '@/components/quotes/quote-chip'
import { Button } from '@/components/ui/button'
import { LiveRefresh } from '@/components/ui/live-refresh'
import { EmptyState, PageTitle, PermissionDenied } from '@/components/ui/states'
import { billRupees } from '@/lib/domain/credit-total'
import type { QuoteStep } from '@/lib/domain/quotes'
import { localDate, showDate } from '@/lib/domain/time'
import { staffPage } from '@/lib/server/access'
import { getT, pageTitle } from '@/lib/server/lang'
import { getSite } from '@/lib/server/site'
import { timeZoneOf } from '@/lib/server/time'

export const generateMetadata = pageTitle('nav.quotes')

export default async function Quotes({ params }: { params: Promise<{ site: string }> }) {
  const t = await getT()
  const site = await getSite((await params).site)
  const staff = await staffPage(site, ['owner', 'manager'])
  if (!staff) return <PermissionDenied />
  const [{ data, error }, zone] = await Promise.all([
    staff.db.from('quotes').select('id, number, status, customer_name, title, total_paise, valid_until, created_at').eq('tenant_id', site.tenantId).order('created_at', { ascending: false }).limit(300),
    timeZoneOf(site.tenantId),
  ])
  if (error) throw new Error(error.message)
  const today = localDate(new Date(), zone)
  const groups = [
    { title: t('quotes.open'), rows: data.filter((q) => ['draft', 'sent'].includes(q.status)) },
    { title: t('quotes.running'), rows: data.filter((q) => q.status === 'accepted') },
    { title: t('quotes.past'), rows: data.filter((q) => ['done', 'declined', 'withdrawn'].includes(q.status)) },
  ].filter((g) => g.rows.length > 0)
  const add = <Button asChild><Link href="/app/quotes/new">{t('quotes.add')}</Link></Button>
  return (
    <>
      <LiveRefresh />
      <PageTitle wide title={t('nav.quotes')} help={t('quotes.help')} action={add} />
      {data.length === 0 && <EmptyState title={t('quotes.none')} help={t('quotes.noneHelp')} />}
      {groups.map((g) => (
        <section key={g.title} className="mb-8">
          <h2 className="text-xl font-bold">{g.title}</h2>
          <ul className="mt-3 panel">
            {g.rows.map((q) => (
              <li key={q.id}><Link href={`/app/quotes/${q.id}`} className="flex min-h-18 items-center gap-4 py-3 leading-snug">
                <span className="min-w-0 flex-1"><span className="block text-lg font-semibold wrap-anywhere">{q.title}</span><span className="tnum block text-ink-soft">{t('quotes.no', { n: q.number })} · {q.customer_name} · {showDate(localDate(new Date(q.created_at), zone), t.lang)}</span></span>
                <span className="flex shrink-0 flex-col items-end gap-1"><span className="tnum font-bold">{billRupees(q.total_paise)}</span><QuoteChip t={t} status={q.status as QuoteStep} expired={q.status === 'sent' && q.valid_until < today} /></span>
              </Link></li>
            ))}
          </ul>
        </section>
      ))}
    </>
  )
}
