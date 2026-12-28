'use client'
import { Search } from 'lucide-react'
import Form from 'next/form'
import { useEffect, useState } from 'react'
import { townFocus } from '@/components/art/town-focus'
import { SelectField } from '@/components/forms/field'
import { Button } from '@/components/ui/button'
import type { Group } from '@/lib/domain/property'
import { countTally, PRICE_STEPS, RENT_STEPS, type Tally } from '@/lib/domain/search'
import { useT } from '@/lib/i18n/client'
import { TypePills } from './type-pills'

/** Questions a buyer can always answer: what, where, and how much. It says how many it will find, and the 3D town behind it lights the kind that is picked. Works without a script. */
export function QuickSearch({ city, areas, groups, rows }: { city: string; areas: { slug: string; name: string }[]; groups: Group[]; rows: Tally }) {
  const t = useT()
  const [lets, sells] = [rows.some((r) => r.rent), rows.some((r) => !r.rent)]
  const [pick, setPick] = useState<{ rent: boolean; type: Group | null; area: string; max: number | null }>({ rent: !sells, type: null, area: '', max: null })
  useEffect(() => () => townFocus.set(null), [])
  const read = (form: HTMLFormElement) => {
    const d = new FormData(form)
    const type = (String(d.get('type') ?? '') || null) as Group | null
    const rent = d.get('for') === 'rent'
    // A budget to buy says nothing about a month's rent.
    setPick({ rent, type, area: String(d.get('area') ?? ''), max: rent === pick.rent ? Number(d.get('max')) || null : null })
    if (type !== townFocus.get()) townFocus.set(type)
  }
  return (
    <Form action={`/${city}`} onChange={(e) => read(e.currentTarget)}>
      {lets && sells ? (
        <fieldset className="mb-3 inline-flex rounded-full border border-line bg-surface p-1">
          <legend className="sr-only">{t('offer.pick')}</legend>
          {(['buy', 'rent'] as const).map((x) => <label key={x} className="press inline-flex min-h-11 cursor-pointer items-center rounded-full px-5 font-semibold text-ink has-checked:bg-ink has-checked:text-ground has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent-text"><input type="radio" name="for" value={x} defaultChecked={x === 'buy'} className="sr-only" />{t(x === 'rent' ? 'offer.toRent' : 'offer.toBuy')}</label>)}
        </fieldset>
      ) : lets && <input type="hidden" name="for" value="rent" />}
      {groups.length > 1 && <TypePills groups={groups} value={null} t={t} className="strip -mx-4 mb-3 px-4 py-1 sm:-mx-6 sm:mb-4 sm:px-6" />}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        {areas.length > 1 && <SelectField label={t('find.area')} name="area" defaultValue="" className="min-w-0"><option value="">{t('find.anyArea')}</option>{areas.map((a) => <option key={a.slug} value={a.slug}>{a.name}</option>)}</SelectField>}
        <SelectField key={String(pick.rent)} label={t(pick.rent ? 'find.rentMax' : 'find.budget')} name="max" defaultValue="" className={areas.length > 1 ? 'min-w-0' : 'col-span-2 sm:col-span-1'}><option value="">{t('find.anyPrice')}</option>{(pick.rent ? RENT_STEPS : PRICE_STEPS).map((n) => <option key={n} value={n}>{t('find.upTo', { n: pick.rent ? `₹${(n * 1000).toLocaleString('en-IN')}` : `${n} ${t('unit.lakh')}` })}</option>)}</SelectField>
        <Button type="submit" size="lg" className="col-span-2 sm:col-span-1 sm:min-h-12"><Search />{t('find.go')}<span className="tnum rounded-full bg-on-accent/15 px-2.5 py-0.5" aria-live="polite">{countTally(rows, pick)}</span></Button>
      </div>
    </Form>
  )
}
