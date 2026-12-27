import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { Chip } from '@/components/ui/chip'
import { EmptyState, PageTitle } from '@/components/ui/states'
import { showDateTime } from '@/lib/domain/time'
import { adminDb } from '@/lib/server/admin-reads'
import { hostingReady } from '@/lib/server/hosting'
import { getT, pageTitle } from '@/lib/server/lang'
import { recheckDomain } from '@/lib/server/platform-admin'

export const generateMetadata = pageTitle('admin.domains')

export default async function AdminDomains() {
  const [t, db, ready] = [await getT(), await adminDb(), await hostingReady()]
  const { data, error } = await db.from('tenant_domains').select('id, hostname, status, error_code, checked_at, tenants(name)').or('kind.eq.custom,error_code.not.is.null').order('checked_at', { ascending: false, nullsFirst: true }).limit(500)
  if (error) throw new Error(error.message)
  const bad = (d: (typeof data)[number]) => Number(d.status === 'error' || !!d.error_code) * 2 + Number(d.status !== 'live')
  return (
    <>
      <PageTitle title={t('admin.domains')} help={t('admin.domainsHelp')} />
      {!ready && <p className="mb-5 rounded-md bg-warning-soft px-4 py-3 font-medium text-warning">{t('admin.noHosting')}</p>}
      {data.length === 0 ? <EmptyState title={t('admin.noDomains')} /> : (
        <ul className="panel">
          {data.toSorted((a, b) => bad(b) - bad(a)).map((d) => (
            <li key={d.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3 leading-snug">
              <span className="min-w-0 flex-1 basis-56"><span className="block font-semibold break-all">{d.hostname}</span><span className="tnum block text-ink-soft">{d.tenants?.name}{d.checked_at && ` · ${showDateTime(d.checked_at, 'UTC', 'en')} UTC`}</span></span>
              <Chip tone={d.error_code || d.status === 'error' ? 'danger' : d.status === 'live' ? 'success' : 'warning'}>{d.error_code ?? d.status}</Chip>
              {ready && <ActionForm action={recheckDomain}><input type="hidden" name="host" value={d.hostname} /><SubmitButton size="sm" variant="secondary" aria-label={`${t('admin.check')}: ${d.hostname}`}>{t('admin.check')}</SubmitButton></ActionForm>}
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
