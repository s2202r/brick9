import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { SelectField } from '@/components/forms/field'
import { EmptyState, PageTitle } from '@/components/ui/states'
import { getT, pageTitle } from '@/lib/server/lang'
import { approveArea, mergeLocation } from '@/lib/server/admin'
import { adminDb } from '@/lib/server/admin-reads'

export const generateMetadata = pageTitle('admin.requests')

export default async function AreaRequests() {
  const t = await getT()
  const db = await adminDb()
  const { data: pending, error } = await db.rpc('pending_areas')
  if (error) throw new Error(error.message)
  const { data: existing, error: existingError } = pending.length
    ? await db.from('locations').select('id, name_en, parent_id').eq('level', 'area').eq('approval', 'approved').in('parent_id', [...new Set(pending.map((p) => p.city_id))]).order('name_en')
    : { data: [], error: null }
  if (existingError) throw new Error(existingError.message)
  return (
    <>
      <PageTitle title={t('admin.requests')} help={t('admin.requestsHelp')} />
      {pending.length === 0 && <EmptyState title={t('admin.noRequests')} />}
      <ul className="divide-y divide-line">
        {pending.map((p) => {
          const options = existing.filter((e) => e.parent_id === p.city_id)
          return (
            <li key={p.id} className="space-y-3 py-5">
              <div>
                <h2 className="text-xl font-bold">{p.name_en} {p.name_hi && <span lang="hi" className="font-normal text-ink-soft">{p.name_hi}</span>}</h2>
                <p className="text-ink-soft">{t('admin.requestBy', { city: p.city, tenant: p.tenant, plots: p.plots })}</p>
              </div>
              <ActionForm action={approveArea}><input type="hidden" name="id" value={p.id} /><SubmitButton>{t('admin.approve')}</SubmitButton></ActionForm>
              {options.length > 0 && (
                <ActionForm action={mergeLocation} className="flex flex-wrap items-end gap-2" confirm={t('admin.mergeConfirm', { name: p.name_en })}>
                  <input type="hidden" name="from" value={p.id} />
                  <input type="hidden" name="stay" value="1" />
                  <SelectField label={t('admin.orMerge')} name="to" required defaultValue="" className="min-w-52 flex-1">
                    <option value="" disabled>{t('common.choose')}</option>
                    {options.map((o) => <option key={o.id} value={o.id}>{o.name_en}</option>)}
                  </SelectField>
                  <SubmitButton variant="secondary">{t('admin.merge')}</SubmitButton>
                </ActionForm>
              )}
            </li>
          )
        })}
      </ul>
    </>
  )
}
