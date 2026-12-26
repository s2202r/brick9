import { Search } from 'lucide-react'
import Form from 'next/form'
import { SelectField } from '@/components/forms/field'
import { Button } from '@/components/ui/button'
import { PRICE_STEPS } from '@/lib/domain/search'
import { getT } from '@/lib/server/lang'

/** Two questions a buyer can always answer: where, and how much. */
export async function QuickSearch({ city, areas }: { city: string; areas: { slug: string; name: string }[] }) {
  const t = await getT()
  return (
    <Form action={`/${city}`} className="mt-6 grid gap-3 sm:grid-cols-2">
      {areas.length > 1 && <SelectField label={t('find.area')} name="area" defaultValue=""><option value="">{t('find.anyArea')}</option>{areas.map((a) => <option key={a.slug} value={a.slug}>{a.name}</option>)}</SelectField>}
      <SelectField label={t('find.budget')} name="max" defaultValue=""><option value="">{t('find.anyPrice')}</option>{PRICE_STEPS.map((n) => <option key={n} value={n}>{t('find.upTo', { n: `${n} ${t('unit.lakh')}` })}</option>)}</SelectField>
      <Button type="submit" size="lg" className="sm:col-span-2"><Search />{t('find.go')}</Button>
    </Form>
  )
}
