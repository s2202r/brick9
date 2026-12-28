import Link from 'next/link'
import { Chip } from '@/components/ui/chip'
import { EmptyState, PageTitle } from '@/components/ui/states'
import { adminTenants } from '@/lib/server/admin-tenants'
import { getT, pageTitle } from '@/lib/server/lang'

export const generateMetadata = pageTitle('admin.tenants')

export default async function Tenants() {
  const [t, all] = [await getT(), await adminTenants()]
  return (
    <>
      <PageTitle title={t('admin.tenants')} help={t('admin.trust')} />
      {all.length === 0 && <EmptyState title={t('admin.noTenants')} />}
      <ul className="space-y-3">
        {all.map((x) => (
          <li key={x.id}>
            <Link href={`/admin/tenants/${x.id}`} className="card press block p-4 leading-snug">
              <span className="flex flex-wrap items-center gap-2"><span className="mr-auto text-lg font-bold">{x.name}</span>{x.reports > 0 && <Chip tone="danger">{t('admin.nReports', { n: x.reports })}</Chip>}<Chip tone={x.status === 'active' ? 'success' : x.status === 'suspended' ? 'danger' : 'warning'}>{t(`admin.status.${x.status}`)}</Chip></span>
              <span className="mt-1 block break-all text-ink-soft">{x.host}</span>
              <span className="mt-1 block">{[t(`business.${x.role ?? 'none'}`), ...x.trades].join(' · ')}</span>
              <span className="tnum mt-2 block">{t('admin.counts', { live: x.live, plots: x.plots, leads: x.leads })} · {x.exempt ? t('admin.exempt') : t('admin.nCredits', { n: x.credits })}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}
