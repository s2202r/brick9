import { ArrowDown, ArrowUp } from 'lucide-react'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { Field, SelectField } from '@/components/forms/field'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { Sheet } from '@/components/ui/sheet'
import { EmptyState, PageTitle, PermissionDenied } from '@/components/ui/states'
import { getT, pageTitle } from '@/lib/server/lang'
import { staffPage } from '@/lib/server/access'
import { getSite } from '@/lib/server/site'
import { addLocation, moveLocation, removeLocation, requestArea, setDefaultCity } from '@/lib/server/tenant-locations'

export const generateMetadata = pageTitle('nav.areas')

function swap(ids: string[], i: number, j: number) {
  const next = [...ids]
  ;[next[i], next[j]] = [next[j]!, next[i]!]
  return next.join(',')
}

export default async function Areas({ params }: { params: Promise<{ site: string }> }) {
  const t = await getT()
  const site = await getSite((await params).site)
  const staff = await staffPage(site, ['owner'])
  if (!staff) return <PermissionDenied />
  const [chosen, allCities] = await Promise.all([
    staff.db.from('tenant_locations').select('location_id, is_default, locations!inner(id, name_en, name_hi, level, parent_id, approval, is_active)').eq('tenant_id', site.tenantId).order('sort_order').order('created_at'),
    staff.db.from('locations').select('id, name_en, name_hi, slug, parent:parent_id(name_en, name_hi, parent:parent_id(name_en, name_hi, is_active), is_active)').eq('level', 'city').eq('approval', 'approved').eq('is_active', true).order('name_en'),
  ])
  if (chosen.error ?? allCities.error) throw new Error((chosen.error ?? allCities.error)!.message)
  const cities = chosen.data!.filter((c) => c.locations.level === 'city')
  const chosenIds = new Set(chosen.data!.map((c) => c.location_id))
  const areas = cities.length
    ? await staff.db.from('locations').select('id, name_en, name_hi, parent_id').in('parent_id', cities.map((c) => c.location_id)).in('approval', ['approved', 'pending']).eq('is_active', true).order('sort_order').order('name_en')
    : { data: [], error: null }
  if (areas.error) throw new Error(areas.error.message)
  const free = allCities.data!.filter((c) => !chosenIds.has(c.id) && c.parent?.is_active && c.parent.parent?.is_active)

  const addCity = free.length > 0 && (
    <Sheet title={t('areas.addCity')} trigger={<Button>{t('areas.addCity')}</Button>}>
      <ActionForm action={addLocation} className="space-y-4">
        <SelectField label={t('areas.city')} name="id" required defaultValue="">
          <option value="" disabled>{t('common.choose')}</option>
          {free.map((c) => <option key={c.id} value={c.id}>{t.place(c)}, {t.place(c.parent?.parent)}</option>)}
        </SelectField>
        <SubmitButton block size="lg">{t('common.add')}</SubmitButton>
      </ActionForm>
    </Sheet>
  )

  return (
    <>
      <PageTitle title={t('nav.areas')} help={t('areas.help')} action={cities.length > 0 && addCity} />
      {cities.length === 0 && <EmptyState title={t('areas.empty')} help={t('areas.emptyHelp')} action={addCity} />}
      <div className="space-y-10">
        {cities.map((city) => {
          const shown = chosen.data!.filter((c) => c.locations.level === 'area' && c.locations.parent_id === city.location_id)
          const ids = shown.map((a) => a.location_id)
          const others = areas.data!.filter((a) => a.parent_id === city.location_id && !chosenIds.has(a.id))
          return (
            <section key={city.location_id} aria-label={t.place(city.locations)}>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line-strong pb-2">
                <h2 className="text-2xl font-bold">{t.place(city.locations)}</h2>
                {city.is_default ? <Chip tone="accent">{t('areas.default')}</Chip> : (
                  <span className="ml-auto flex gap-1">
                    <ActionForm action={setDefaultCity}><input type="hidden" name="id" value={city.location_id} /><SubmitButton variant="quiet" size="sm">{t('areas.makeDefault')}</SubmitButton></ActionForm>
                    <ActionForm action={removeLocation} confirm={t('areas.removeCity')}><input type="hidden" name="id" value={city.location_id} /><SubmitButton variant="quiet" size="sm">{t('common.remove')}</SubmitButton></ActionForm>
                  </span>
                )}
              </div>
              {shown.length === 0 && <p className="py-4 text-ink-soft">{t('areas.none')}</p>}
              <ol className="divide-y divide-line">
                {shown.map((area, i) => (
                  <li key={area.location_id} className="flex items-center gap-1 py-1.5">
                    <p className="min-w-0 flex-1 leading-snug">
                      <span className="mr-2 font-semibold">{t.place(area.locations)}</span>
                      {area.locations.approval === 'pending' && <Chip tone="warning">{t('areas.pending')}</Chip>}
                      {!area.locations.is_active && <Chip tone="danger">{t('areas.off')}</Chip>}
                    </p>
                    <ActionForm action={moveLocation}>
                      <span className="flex">
                        <SubmitButton name="order" value={i > 0 ? swap(ids, i, i - 1) : ''} disabled={i === 0} variant="quiet" size="sm" className="w-11 px-0" aria-label={t('areas.up', { name: t.place(area.locations) })}><ArrowUp /></SubmitButton>
                        <SubmitButton name="order" value={i < ids.length - 1 ? swap(ids, i, i + 1) : ''} disabled={i === ids.length - 1} variant="quiet" size="sm" className="w-11 px-0" aria-label={t('areas.down', { name: t.place(area.locations) })}><ArrowDown /></SubmitButton>
                      </span>
                    </ActionForm>
                    <ActionForm action={removeLocation}><input type="hidden" name="id" value={area.location_id} /><SubmitButton variant="quiet" size="sm" aria-label={`${t('common.remove')}: ${t.place(area.locations)}`}>{t('common.remove')}</SubmitButton></ActionForm>
                  </li>
                ))}
              </ol>
              <div className="mt-3 flex flex-wrap gap-2">
                {others.length > 0 && (
                  <Sheet title={t('areas.addArea')} trigger={<Button variant="secondary">{t('areas.addArea')}</Button>}>
                    <ul className="divide-y divide-line">
                      {others.map((a) => (
                        <li key={a.id}>
                          <ActionForm action={addLocation} className="flex flex-wrap items-center justify-between gap-3 py-1.5">
                            <input type="hidden" name="id" value={a.id} />
                            <span className="font-medium">{t.place(a)}</span>
                            <SubmitButton variant="secondary" size="sm" aria-label={`${t('common.add')}: ${t.place(a)}`}>{t('common.add')}</SubmitButton>
                          </ActionForm>
                        </li>
                      ))}
                    </ul>
                  </Sheet>
                )}
                <Sheet title={t('areas.request')} trigger={<Button variant="secondary">{t('areas.request')}</Button>}>
                  <ActionForm action={requestArea} resetOnSuccess className="space-y-4">
                    <p className="text-ink-soft">{t('areas.requestHelp', { city: t.place(city.locations) })}</p>
                    <input type="hidden" name="city" value={city.location_id} />
                    <Field label={t('areas.nameEn')} name="name" required minLength={2} maxLength={100} />
                    <Field label={t('areas.nameHi')} name="nameHi" maxLength={100} lang="hi" />
                    <SubmitButton block size="lg">{t('areas.requestSend')}</SubmitButton>
                  </ActionForm>
                </Sheet>
              </div>
            </section>
          )
        })}
      </div>
    </>
  )
}
