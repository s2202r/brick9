import Link from 'next/link'
import { notFound } from 'next/navigation'
import { z } from 'zod'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { Field, SelectField } from '@/components/forms/field'
import { PageTitle } from '@/components/ui/states'
import { getT, pageTitle } from '@/lib/server/lang'
import { deleteLocation, mergeLocation, setLocationActive, updateLocation } from '@/lib/server/admin'
import { adminDb } from '@/lib/server/admin-reads'

export const generateMetadata = pageTitle('admin.editLocation')

export default async function EditLocation({ params }: { params: Promise<{ id: string }> }) {
  const t = await getT()
  const id = z.uuid().safeParse((await params).id)
  if (!id.success) notFound()
  const db = await adminDb()
  const { data: l, error } = await db.from('locations').select('id, level, name_en, name_hi, slug, center_lat, center_lng, sort_order, is_active, approval, parent_id, merged_into_id').eq('id', id.data).maybeSingle()
  if (error) throw new Error(error.message)
  if (!l || l.level === 'country') notFound()
  if (l.merged_into_id) return <PageTitle title={l.name_en} help={<Link className="text-accent-text underline" href={`/admin/locations/${l.merged_into_id}`}>{t('admin.wasMerged')}</Link>} />

  // Cities and areas are offered from the same district or city; the whole country would be far too long.
  let near = db.from('locations').select('id, name_en, parent:parent_id(name_en)').eq('level', l.level).eq('approval', 'approved').neq('id', l.id).order('name_en').limit(1000)
  if (l.level === 'city' || l.level === 'area') near = near.eq('parent_id', l.parent_id!)
  const { data: others, error: othersError } = await near
  if (othersError) throw new Error(othersError.message)

  return (
    <>
      <Link className="inline-flex min-h-11 items-center text-accent-text" href={`/admin/locations?parent=${l.parent_id}`}>{t('common.back')}</Link>
      <PageTitle title={l.name_en} help={t(`admin.level.${l.level}`)} />
      <ActionForm action={updateLocation} className="space-y-4">
        <input type="hidden" name="id" value={l.id} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('areas.nameEn')} name="name_en" defaultValue={l.name_en} required maxLength={100} />
          <Field label={t('areas.nameHi')} name="name_hi" defaultValue={l.name_hi} maxLength={100} lang="hi" />
          <Field label={t('admin.slug')} name="slug" defaultValue={l.slug} hint={t('admin.slugHelp')} />
          <Field label={t('admin.order')} name="sort_order" type="number" min={0} defaultValue={l.sort_order} />
          <Field label={t('admin.lat')} name="center_lat" type="number" step="any" defaultValue={l.center_lat ?? ''} />
          <Field label={t('admin.lng')} name="center_lng" type="number" step="any" defaultValue={l.center_lng ?? ''} />
        </div>
        <SubmitButton>{t('common.save')}</SubmitButton>
      </ActionForm>

      <section className="mt-10 border-t border-line pt-6">
        <h2 className="text-xl font-bold">{t(l.is_active ? 'admin.turnOff' : 'admin.turnOn')}</h2>
        <p className="mt-1 mb-3 max-w-[60ch] text-ink-soft">{t('admin.offHelp')}</p>
        <ActionForm action={setLocationActive}>
          <input type="hidden" name="id" value={l.id} />
          <input type="hidden" name="active" value={String(!l.is_active)} />
          <SubmitButton variant="secondary">{t(l.is_active ? 'admin.turnOff' : 'admin.turnOn')}</SubmitButton>
        </ActionForm>
      </section>

      {others.length > 0 && (
        <section className="mt-8 border-t border-line pt-6">
          <h2 className="text-xl font-bold">{t('admin.merge')}</h2>
          <p className="mt-1 mb-3 max-w-[60ch] text-ink-soft">{t('admin.mergeHelp', { name: l.name_en })}</p>
          <ActionForm action={mergeLocation} className="space-y-4" confirm={t('admin.mergeConfirm', { name: l.name_en })}>
            <input type="hidden" name="from" value={l.id} />
            <SelectField label={t('admin.mergeInto')} name="to" required defaultValue="">
              <option value="" disabled>{t('common.choose')}</option>
              {others.map((o) => <option key={o.id} value={o.id}>{o.name_en}, {o.parent?.name_en}</option>)}
            </SelectField>
            <SubmitButton variant="danger">{t('admin.merge')}</SubmitButton>
          </ActionForm>
        </section>
      )}

      <section className="mt-8 border-t border-line pt-6">
        <h2 className="text-xl font-bold">{t('admin.delete')}</h2>
        <p className="mt-1 mb-3 max-w-[60ch] text-ink-soft">{t('admin.deleteHelp')}</p>
        <ActionForm action={deleteLocation} confirm={t('admin.deleteConfirm', { name: l.name_en })}>
          <input type="hidden" name="id" value={l.id} />
          <SubmitButton variant="danger">{t('admin.delete')}</SubmitButton>
        </ActionForm>
      </section>
    </>
  )
}
