import Link from 'next/link'
import { EmptyState, PageTitle, PermissionDenied } from '@/components/ui/states'
import { billRupees } from '@/lib/domain/credit-total'
import { showDate } from '@/lib/domain/time'
import { staffPage } from '@/lib/server/access'
import { getT, pageTitle } from '@/lib/server/lang'
import { getSite } from '@/lib/server/site'

export const generateMetadata = pageTitle('nav.invoices')

export default async function Invoices({ params }: { params: Promise<{ site: string }> }) {
  const t = await getT()
  const site = await getSite((await params).site)
  const staff = await staffPage(site, ['owner'])
  if (!staff) return <PermissionDenied />
  const { data, error } = await staff.db.from('invoices').select('id, number, issued_on, credits, total_paise').eq('tenant_id', site.tenantId).order('created_at', { ascending: false }).limit(200)
  if (error) throw new Error(error.message)
  return (
    <>
      <PageTitle title={t('nav.invoices')} help={t('invoices.help')} />
      {data.length === 0 ? <EmptyState title={t('invoices.none')} help={t('invoices.noneHelp')} /> : (
        <ul className="panel">
          {data.map((i) => (
            <li key={i.id}>
              <Link href={`/app/settings/invoices/${i.id}`} className="flex min-h-16 items-center gap-4 py-3 leading-snug">
                <span className="min-w-0 flex-1"><span className="tnum block font-semibold">{i.number}</span><span className="tnum block text-ink-soft">{showDate(i.issued_on, t.lang)} · {t('invoices.credits', { n: i.credits })}</span></span>
                <span className="tnum text-lg font-bold">{billRupees(i.total_paise)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
