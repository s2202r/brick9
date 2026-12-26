import { CheckField, Field } from '@/components/forms/field'
import { FormSheet } from '@/components/forms/form-sheet'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { EmptyState, PageTitle, PermissionDenied } from '@/components/ui/states'
import { showTime } from '@/lib/domain/visits'
import { getT, pageTitle } from '@/lib/server/lang'
import { staffPage } from '@/lib/server/access'
import { saveSlot } from '@/lib/server/settings'
import { getSite } from '@/lib/server/site'

export const generateMetadata = pageTitle('nav.slots')

export default async function Slots({ params }: { params: Promise<{ site: string }> }) {
  const t = await getT()
  const site = await getSite((await params).site)
  const staff = await staffPage(site, ['owner', 'manager'])
  if (!staff) return <PermissionDenied />
  const { data, error } = await staff.db.from('visit_slots').select('id, starts_at, ends_at, capacity, is_active').eq('tenant_id', site.tenantId).order('starts_at')
  if (error) throw new Error(error.message)
  const fields = (s?: (typeof data)[number]) => (
    <>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t('slots.from')} name="from" type="time" required defaultValue={s?.starts_at.slice(0, 5)} />
        <Field label={t('slots.to')} name="to" type="time" required defaultValue={s?.ends_at.slice(0, 5)} />
      </div>
      <Field label={t('slots.capacity')} name="capacity" type="number" inputMode="numeric" min={1} max={100} required defaultValue={s?.capacity ?? 3} />
    </>
  )
  return (
    <>
      <PageTitle title={t('nav.slots')} help={t('slots.help')} action={<FormSheet title={t('slots.add')} trigger={<Button>{t('slots.add')}</Button>} action={saveSlot} submit={t('common.save')}>{fields()}</FormSheet>} />
      {data.length === 0 && <EmptyState title={t('slots.empty')} />}
      <ul className="panel">
        {data.map((s) => {
          const label = `${showTime(s.starts_at)} – ${showTime(s.ends_at)}`
          return (
            <li key={s.id} className="flex items-center justify-between gap-4 py-3">
              <span className="tnum leading-snug"><span className="flex items-center gap-2 text-lg font-semibold">{label}{!s.is_active && <Chip>{t('team.disabled')}</Chip>}</span><span className="text-ink-soft">{t('slots.count', { n: s.capacity })}</span></span>
              <FormSheet title={label} trigger={<Button variant="secondary" size="sm" aria-label={`${t('common.edit')}: ${label}`}>{t('common.edit')}</Button>} action={saveSlot} submit={t('common.save')}>
                <input type="hidden" name="id" value={s.id} />{fields(s)}<CheckField name="active" label={t('slots.active')} defaultChecked={s.is_active} />
              </FormSheet>
            </li>
          )
        })}
      </ul>
    </>
  )
}
