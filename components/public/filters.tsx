import Form from 'next/form'
import { CheckField, SelectField, Field } from '@/components/forms/field'
import { Button } from '@/components/ui/button'
import type { Group } from '@/lib/domain/property'
import { BED_STEPS, PRICE_STEPS, ROAD_STEPS, SORTS, type Filters } from '@/lib/domain/search'
import type { Translate } from '@/lib/i18n'
import type { SiteCity } from '@/lib/server/public'

/** Plain links and a GET form, so every search is an address that can be shared or gone back to. */
export function FilterForm({ f, city, action, areas, groups, beds, t }: { f: Filters; city: SiteCity | null; action: string; areas: SiteCity['areas']; groups: Group[]; beds: boolean; t: Translate }) {
  const lakh = (n: number) => `${n} ${t('unit.lakh')}`
  const price = (label: string, name: string, value: number | null) => (
    <SelectField label={label} name={name} defaultValue={value ?? ''}>
      <option value="">{t('find.any')}</option>
      {value !== null && !PRICE_STEPS.includes(value as 5) && <option value={value}>{lakh(value)}</option>}
      {PRICE_STEPS.map((n) => <option key={n} value={n}>{lakh(n)}</option>)}
    </SelectField>
  )
  return (
    <Form action={action} className="space-y-5 pb-2">
      {f.view === 'map' && <input type="hidden" name="view" value="map" />}
      {groups.length > 1 && <SelectField label={t('find.type')} name="type" defaultValue={f.type ?? ''}><option value="">{t('find.allTypes')}</option>{groups.map((g) => <option key={g} value={g}>{t(`group.${g}`)}</option>)}</SelectField>}
      {areas.length > 1 && (
        <fieldset><legend className="font-medium">{t('find.areas')}</legend>
          <div className="mt-1 grid sm:grid-cols-2 lg:grid-cols-1">{areas.map((a) => <CheckField key={a.slug} name="area" value={a.slug} label={t.place(a)} defaultChecked={f.areas.includes(a.slug)} />)}</div>
        </fieldset>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">{price(t('find.priceMin'), 'min', f.min)}{price(t('find.priceMax'), 'max', f.max)}</div>
      {city?.unit && (
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('find.sizeMin', { unit: t.place(city.unit) })} name="smin" type="number" inputMode="decimal" step="any" min={0} defaultValue={f.sizeMin ?? ''} />
          <Field label={t('find.sizeMax', { unit: t.place(city.unit) })} name="smax" type="number" inputMode="decimal" step="any" min={0} defaultValue={f.sizeMax ?? ''} />
        </div>
      )}
      {beds && <SelectField label={t('find.beds')} name="beds" defaultValue={f.beds ?? ''}><option value="">{t('find.any')}</option>{BED_STEPS.map((n) => <option key={n} value={n}>{t('find.atLeast', { n: `${n} BHK` })}</option>)}</SelectField>}
      <SelectField label={t('find.road')} name="road" defaultValue={f.road ?? ''}><option value="">{t('find.any')}</option>{ROAD_STEPS.map((n) => <option key={n} value={n}>{t('find.atLeast', { n: t('unit.ft', { n }) })}</option>)}</SelectField>
      <SelectField label={t('find.sort')} name="sort" defaultValue={f.sort}>{SORTS.map((s) => <option key={s} value={s}>{t(`find.sort.${s}`)}</option>)}</SelectField>
      <Button type="submit" block size="lg">{t('find.show')}</Button>
    </Form>
  )
}
