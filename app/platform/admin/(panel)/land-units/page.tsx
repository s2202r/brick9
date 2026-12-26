import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { CheckField, Field, SelectField } from '@/components/forms/field'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { Sheet } from '@/components/ui/sheet'
import { PageTitle } from '@/components/ui/states'
import { getT, pageTitle } from '@/lib/server/lang'
import { saveUnit } from '@/lib/server/admin'
import { adminDb, placesAbove } from '@/lib/server/admin-reads'

export const generateMetadata = pageTitle('admin.units')

export default async function LandUnits() {
  const t = await getT()
  const [places, units] = await Promise.all([
    placesAbove(['country', 'state', 'district']),
    (await adminDb()).from('land_units').select('id, location_id, code, name_en, name_hi, sqm_factor, sort_order, is_active, is_default').order('sort_order').order('code'),
  ])
  if (units.error) throw new Error(units.error.message)
  type Unit = (typeof units.data)[number]

  const form = (u?: Unit) => (
    <ActionForm action={saveUnit} className="space-y-4" resetOnSuccess={!u}>
      {u && <input type="hidden" name="id" value={u.id} />}
      <SelectField label={t('units.place')} name="location_id" defaultValue={u?.location_id} hint={t('units.placeHelp')}>{places.map((p) => <option key={p.id} value={p.id}>{p.label} ({t(`level.${p.level}`)})</option>)}</SelectField>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t('areas.nameEn')} name="name_en" required defaultValue={u?.name_en} />
        <Field label={t('areas.nameHi')} name="name_hi" lang="hi" defaultValue={u?.name_hi} />
        <Field label={t('units.code')} name="code" required pattern="[a-z0-9_]+" defaultValue={u?.code} />
        <Field label={t('admin.order')} name="sort_order" type="number" min={0} defaultValue={u?.sort_order ?? 10} />
      </div>
      <Field label={t('units.factor')} name="sqm_factor" type="number" step="any" min="0" required defaultValue={u?.sqm_factor} hint={t('units.factorHelp')} />
      <CheckField name="is_active" defaultChecked={u?.is_active ?? true} label={t('units.active')} />
      <SubmitButton block size="lg">{t('common.save')}</SubmitButton>
    </ActionForm>
  )
  return (
    <>
      <PageTitle title={t('admin.units')} help={t('units.help')} action={<Sheet title={t('units.add')} trigger={<Button>{t('units.add')}</Button>}>{form()}</Sheet>} />
      <ul className="divide-y divide-line">
        {units.data.map((u) => (
          <li key={u.id} className="flex items-center gap-3 py-3">
            <div className="min-w-0 flex-1 leading-snug">
              <p className="flex flex-wrap items-center gap-2 font-semibold">{u.name_en}{u.is_default && <Chip tone="accent">{t('areas.default')}</Chip>}{!u.is_active && <Chip tone="danger">{t('areas.off')}</Chip>}</p>
              <p className="tnum text-ink-soft">{places.find((p) => p.id === u.location_id)?.label} · 1 {u.name_en} = {u.sqm_factor} {t('unit.sqm')}</p>
            </div>
            <Sheet title={u.name_en} trigger={<Button variant="secondary" size="sm">{t('common.edit')}</Button>}>{form(u)}</Sheet>
          </li>
        ))}
      </ul>
    </>
  )
}
