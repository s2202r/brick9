import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { CheckField, Field, SelectField, TextField } from '@/components/forms/field'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { Sheet } from '@/components/ui/sheet'
import { EmptyState, PageTitle } from '@/components/ui/states'
import { getT, pageTitle } from '@/lib/server/lang'
import { saveRule } from '@/lib/server/admin'
import { adminDb, placesAbove } from '@/lib/server/admin-reads'

export const generateMetadata = pageTitle('admin.rules')

const USES = ['residential', 'agricultural', 'horticultural', 'commercial', 'industrial', 'mixed'] as const
const TYPES = ['buyer_limit', 'notice', 'stamp_duty'] as const

export default async function StateRules() {
  const t = await getT()
  const [places, rules] = await Promise.all([
    placesAbove(['state', 'district']),
    (await adminDb()).from('state_rules').select('*').order('created_at'),
  ])
  if (rules.error) throw new Error(rules.error.message)
  type Rule = (typeof rules.data)[number]

  const form = (r?: Rule) => (
    <ActionForm action={saveRule} className="space-y-4" resetOnSuccess={!r}>
      {r && <input type="hidden" name="id" value={r.id} />}
      <SelectField label={t('units.place')} name="location_id" defaultValue={r?.location_id}>{places.map((p) => <option key={p.id} value={p.id}>{p.label} ({t(`level.${p.level}`)})</option>)}</SelectField>
      <SelectField label={t('rules.type')} name="rule_type" defaultValue={r?.rule_type}>{TYPES.map((x) => <option key={x} value={x}>{t(`rules.type.${x}`)}</option>)}</SelectField>
      <div className="grid grid-cols-2 gap-3">
        <SelectField label={t('rules.buyers')} name="buyer_scope" defaultValue={r?.buyer_scope}><option value="any">{t('rules.buyers.any')}</option><option value="outside_state">{t('rules.buyers.outside')}</option></SelectField>
        <SelectField label={t('rules.municipal')} name="municipal" defaultValue={r?.municipal}><option value="any">{t('rules.municipal.any')}</option><option value="inside">{t('rules.municipal.inside')}</option><option value="outside">{t('rules.municipal.outside')}</option></SelectField>
      </div>
      <fieldset>
        <legend className="font-medium">{t('rules.uses')}</legend>
        <div className="grid grid-cols-2">{USES.map((u) => <CheckField key={u} name="land_uses" value={u} defaultChecked={r?.land_uses.includes(u)} label={t(`use.${u}`)} />)}</div>
      </fieldset>
      <Field label={t('rules.max')} name="max_sqm" type="number" step="any" min="0" defaultValue={r?.max_sqm ?? ''} />
      <TextField label={t('rules.wording')} name="wording" required defaultValue={r?.wording} />
      <TextField label={t('rules.wordingEn')} name="wording_en" defaultValue={r?.wording_en} />
      <TextField label={t('rules.wordingHi')} name="wording_hi" lang="hi" defaultValue={r?.wording_hi} />
      <Field label={t('rules.source')} name="source_url" type="url" defaultValue={r?.source_url ?? ''} />
      <div className="grid grid-cols-2 gap-3">
        <Field label={t('rules.from')} name="effective_from" type="date" defaultValue={r?.effective_from ?? ''} />
        <Field label={t('rules.to')} name="effective_to" type="date" defaultValue={r?.effective_to ?? ''} />
      </div>
      <Field label={t('rules.checked')} name="last_checked" type="date" defaultValue={r?.last_checked ?? ''} hint={t('rules.checkedHelp')} />
      <TextField label={t('rules.note')} name="internal_note" defaultValue={r?.internal_note} />
      <CheckField name="is_active" defaultChecked={r?.is_active ?? true} label={t('units.active')} />
      <SubmitButton block size="lg">{t('common.save')}</SubmitButton>
    </ActionForm>
  )
  const add = places.length > 0 && <Sheet title={t('rules.add')} trigger={<Button>{t('rules.add')}</Button>}>{form()}</Sheet>
  return (
    <>
      <PageTitle title={t('admin.rules')} help={t('rules.help')} action={rules.data.length > 0 && add} />
      {rules.data.length === 0 && <EmptyState title={t('rules.empty')} action={add} />}
      <ul className="divide-y divide-line">
        {rules.data.map((r) => (
          <li key={r.id} className="space-y-2 py-5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold">{places.find((p) => p.id === r.location_id)?.label}</h2>
              {r.last_checked ? <Chip tone="success">{t('rules.checkedOn', { date: r.last_checked })}</Chip> : <Chip tone="warning">{t('rules.unchecked')}</Chip>}
              {!r.is_active && <Chip tone="danger">{t('areas.off')}</Chip>}
            </div>
            <p className="max-w-[65ch]">{r.wording}</p>
            {r.internal_note && <p className="max-w-[65ch] text-base text-ink-soft">{r.internal_note}</p>}
            <Sheet title={t('rules.edit')} trigger={<Button variant="secondary" size="sm">{t('common.edit')}</Button>}>{form(r)}</Sheet>
          </li>
        ))}
      </ul>
    </>
  )
}
