import Link from 'next/link'
import { Chip } from '@/components/ui/chip'
import { EmptyState, PageTitle, PermissionDenied } from '@/components/ui/states'
import { formatRupees } from '@/lib/domain/money'
import { getT, pageTitle } from '@/lib/server/lang'
import { staffPage } from '@/lib/server/access'
import { getSite } from '@/lib/server/site'

export const generateMetadata = pageTitle('commission.title')

export default async function Commission({ params }: { params: Promise<{ site: string }> }) {
  const t = await getT()
  const site = await getSite((await params).site)
  const staff = await staffPage(site, ['owner', 'agent'])
  if (!staff) return <PermissionDenied />
  const isOwner = staff.membership.role === 'owner'
  // An agent's token returns only their own rows.
  const { data, error } = await staff.db.from('commissions').select('id, deal_id, total_paise, payable_paise, paid_paise, status, plots(code, locations(name_en, name_hi)), memberships(display_name)')
    .eq('tenant_id', site.tenantId).order('created_at', { ascending: false }).limit(300)
  if (error) throw new Error(error.message)
  const live = data.filter((c) => c.status !== 'cancelled')
  return (
    <>
      <PageTitle wide title={t('commission.title')} />
      {data.length === 0 ? <EmptyState title={t('commission.empty')} help={isOwner ? undefined : t('commission.emptyHelp')} /> : (
        <>
          <dl className="tnum grid grid-cols-2 gap-3">
            <div className="survey rounded-lg bg-accent p-4 text-on-accent shadow-soft"><dt>{t(isOwner ? 'commission.payable' : 'commission.payableAgent')}</dt><dd className="text-2xl font-bold">{formatRupees(live.reduce((n, c) => n + c.payable_paise - c.paid_paise, 0))}</dd></div>
            <div className="card p-4"><dt className="text-ink-soft">{t(isOwner ? 'commission.paidOwner' : 'commission.paid')}</dt><dd className="text-2xl font-bold">{formatRupees(live.reduce((n, c) => n + c.paid_paise, 0))}</dd></div>
          </dl>
          <ul className="mt-5 panel">
            {data.map((c) => {
              const row = (
                <span className="flex min-h-16 items-center justify-between gap-4 py-3 leading-snug">
                  <span><span className="block text-lg font-semibold">{isOwner ? c.memberships?.display_name : c.plots?.code.toUpperCase()}</span><span className="tnum block text-ink-soft">{isOwner && `${c.plots?.code.toUpperCase()} · `}{t.place(c.plots?.locations)}{c.total_paise !== null && ` · ${t('commission.total', { amount: formatRupees(c.total_paise) })}`}</span></span>
                  <Chip className="shrink-0" tone={c.status === 'paid' ? 'success' : c.status === 'payable' || c.status === 'rate_needed' ? 'warning' : 'neutral'}>{t(c.status === 'payable' ? 'commission.st_payable' : c.status === 'paid' ? 'commission.st_paid' : `commission.${c.status as 'waiting'}`)}</Chip>
                </span>
              )
              return <li key={c.id}>{isOwner ? <Link href={`/app/deals/${c.deal_id}`}>{row}</Link> : row}</li>
            })}
          </ul>
          <p className="mt-4 text-base text-ink-soft">{t('deals.gross')}</p>
        </>
      )}
    </>
  )
}
