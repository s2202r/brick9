import { Search } from 'lucide-react'
import Form from 'next/form'
import { SelectField } from '@/components/forms/field'
import { Button } from '@/components/ui/button'
import type { Group } from '@/lib/domain/property'
import { PRICE_STEPS } from '@/lib/domain/search'
import type { Translate } from '@/lib/i18n'
import { cn } from '@/lib/utils'

/** One kind of property, chosen with one tap. Works without a script. */
export function TypePills({ groups, value, t, className }: { groups: Group[]; value: Group | null; t: Translate; className?: string }) {
  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">{t('find.type')}</legend>
      <div className={cn('flex gap-2', className)}>
        {[null, ...groups].map((g) => (
          <label key={g ?? 'all'} className="press relative inline-flex min-h-11 shrink-0 cursor-pointer items-center rounded-full border border-line-strong/50 bg-surface px-4 font-semibold text-ink has-checked:border-accent has-checked:bg-accent has-checked:text-on-accent has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent-text">
            <input type="radio" name="type" value={g ?? ''} defaultChecked={g === value} className="sr-only" />{t(g ? `group.${g}` : 'find.allTypes')}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/** Questions a buyer can always answer: what, where, and how much. */
export function QuickSearch({ city, areas, groups, t }: { city: string; areas: { slug: string; name: string }[]; groups: Group[]; t: Translate }) {
  return (
    <Form action={`/${city}`}>
      {groups.length > 1 && <TypePills groups={groups} value={null} t={t} className="strip -mx-5 mb-4 px-5 py-1 sm:-mx-7 sm:px-7" />}
      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        {areas.length > 1 && <SelectField label={t('find.area')} name="area" defaultValue=""><option value="">{t('find.anyArea')}</option>{areas.map((a) => <option key={a.slug} value={a.slug}>{a.name}</option>)}</SelectField>}
        <SelectField label={t('find.budget')} name="max" defaultValue=""><option value="">{t('find.anyPrice')}</option>{PRICE_STEPS.map((n) => <option key={n} value={n}>{t('find.upTo', { n: `${n} ${t('unit.lakh')}` })}</option>)}</SelectField>
        <Button type="submit" size="lg" className="sm:min-h-12"><Search />{t('find.go')}</Button>
      </div>
    </Form>
  )
}
