import Link from 'next/link'
import { Field } from '@/components/forms/field'
import { FormSheet } from '@/components/forms/form-sheet'
import { Button } from '@/components/ui/button'
import { EmptyState, PageTitle } from '@/components/ui/states'
import { showDateTime } from '@/lib/domain/time'
import { adminDb } from '@/lib/server/admin-reads'
import { getT, isMessageKey, pageTitle } from '@/lib/server/lang'
import { closeReport } from '@/lib/server/platform-admin'

export const generateMetadata = pageTitle('admin.reports')

export default async function AdminAbuse() {
  const [t, db] = [await getT(), await adminDb()]
  const { data, error } = await db.from('abuse_reports').select('id, tenant_id, plot_code, kind, message, contact, status, answer, created_at, tenants(name)').order('status', { ascending: false }).order('created_at', { ascending: false }).limit(200)
  if (error) throw new Error(error.message)
  return (
    <>
      <PageTitle title={t('admin.reports')} help={t('admin.reportsHelp')} />
      {data.length === 0 && <EmptyState title={t('admin.noReports')} />}
      <ul className="space-y-3">
        {data.map((r) => {
          const key = `report.kind.${r.kind}`
          return (
            <li key={r.id} className="card p-4">
              <h2 className="text-lg font-bold">{isMessageKey(key) ? t(key) : r.kind}</h2>
              <p className="tnum text-ink-soft"><Link className="font-medium text-accent-text underline underline-offset-4" href={`/admin/tenants/${r.tenant_id}`}>{r.tenants?.name}</Link>{r.plot_code && ` · ${r.plot_code.toUpperCase()}`} · {showDateTime(r.created_at, 'UTC', 'en')} UTC</p>
              <p className="mt-2 whitespace-pre-line break-words">{r.message}</p>
              {r.contact && <p className="mt-2 text-ink-soft">{t('admin.contact')}: {r.contact}</p>}
              {r.status === 'closed' ? <p className="mt-3 rounded-md bg-sunken px-3 py-2">{r.answer}</p> : (
                <div className="mt-3"><FormSheet title={t('admin.close')} trigger={<Button size="sm" variant="secondary">{t('admin.close')}</Button>} action={closeReport} submit={t('admin.close')}><input type="hidden" name="report" value={r.id} /><Field label={t('admin.closeNote')} name="answer" required minLength={3} maxLength={200} /></FormSheet></div>
              )}
            </li>
          )
        })}
      </ul>
    </>
  )
}
