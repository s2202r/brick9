import { CheckField, Field } from '@/components/forms/field'
import { FormSheet } from '@/components/forms/form-sheet'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { PageTitle } from '@/components/ui/states'
import { adminDb } from '@/lib/server/admin-reads'
import { getT, pageTitle } from '@/lib/server/lang'
import { saveTrade } from '@/lib/server/platform-admin'

export const generateMetadata = pageTitle('admin.trades')

export default async function Trades() {
  const t = await getT()
  const { data, error } = await (await adminDb()).from('trades').select('id, slug, name_en, name_hi, sort_order, is_active').order('sort_order').order('name_en')
  if (error) throw new Error(error.message)
  const fields = (x?: (typeof data)[number]) => (
    <>
      {x && <input type="hidden" name="id" value={x.id} />}
      <Field label={t('areas.nameEn')} name="name_en" required minLength={2} maxLength={60} defaultValue={x?.name_en} />
      <Field label={t('areas.nameHi')} name="name_hi" lang="hi" maxLength={60} defaultValue={x?.name_hi} />
      <Field label={t('admin.order')} name="sort" type="number" min={0} max={9999} required defaultValue={x?.sort_order ?? 100} />
      <CheckField name="active" label={t('admin.tradeActive')} defaultChecked={x?.is_active ?? true} />
    </>
  )
  return (
    <>
      <PageTitle title={t('admin.trades')} help={t('admin.tradesHelp')} action={<FormSheet title={t('admin.addTrade')} trigger={<Button>{t('admin.addTrade')}</Button>} action={saveTrade} submit={t('common.save')}>{fields()}</FormSheet>} />
      <ul className="panel">
        {data.map((x) => (
          <li key={x.id} className="flex items-center gap-3 py-3 leading-snug">
            <span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-2 text-lg font-semibold">{x.name_en}{!x.is_active && <Chip tone="danger">{t('areas.off')}</Chip>}</span><span className="block text-ink-soft">{x.name_hi} · /professionals/{x.slug}</span></span>
            <FormSheet title={x.name_en} trigger={<Button size="sm" variant="secondary" aria-label={`${t('common.edit')}: ${x.name_en}`}>{t('common.edit')}</Button>} action={saveTrade} submit={t('common.save')}>{fields(x)}</FormSheet>
          </li>
        ))}
      </ul>
    </>
  )
}
