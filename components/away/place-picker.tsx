'use client'
import { useEffect, useState, type ReactNode } from 'react'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { CheckField, Field, SelectField } from '@/components/forms/field'
import { Sheet } from '@/components/ui/sheet'
import { useT } from '@/lib/i18n/client'
import { addAreas, placesIn, type Place } from '@/lib/server/places'
import { addLocation } from '@/lib/server/tenant-locations'

/** undefined while loading, null when it could not be loaded. */
function usePlaces(parent: string | null | undefined): Place[] | null | undefined {
  const [state, setState] = useState<{ parent: string | null; places: Place[] | null }>()
  useEffect(() => {
    if (parent === undefined) return
    let current = true
    placesIn(parent).catch(() => null).then((places) => { if (current) setState({ parent, places }) })
    return () => { current = false }
  }, [parent])
  return state && state.parent === parent ? state.places : undefined
}

/** One step of the way down. The next step appears once this one is chosen. */
function Step({ label, parent, name, taken = [], onPick }: { label: string; parent: string | null; name?: string; taken?: string[]; onPick?: (id: string) => void }) {
  const t = useT()
  const places = usePlaces(parent)
  if (places === null) return <p role="alert" className="font-medium text-danger">{t('areas.loadFailed')}</p>
  const free = places?.filter((p) => !taken.includes(p.id))
  if (free?.length === 0) return <p className="text-ink-soft">{t('areas.nothingHere')}</p>
  return (
    <SelectField label={label} name={name} required defaultValue="" key={places ? 'ready' : 'loading'} disabled={!places} onChange={(e) => onPick?.(e.currentTarget.value)}>
      <option value="" disabled>{t(places ? 'common.choose' : 'common.loading')}</option>
      {free?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
    </SelectField>
  )
}

/** State, district, then city. */
export function CitySheet({ trigger, chosen }: { trigger: ReactNode; chosen: string[] }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const [state, setState] = useState<string>()
  const [district, setDistrict] = useState<string>()
  return (
    <Sheet title={t('areas.addCity')} trigger={trigger} open={open} onOpenChange={(o) => { setOpen(o); setState(undefined); setDistrict(undefined) }}>
      <ActionForm action={addLocation} className="space-y-4" onDone={() => setOpen(false)}>
        <Step label={t('areas.state')} parent={null} onPick={(id) => { setState(id); setDistrict(undefined) }} />
        {state && <Step key={state} label={t('areas.district')} parent={state} onPick={setDistrict} />}
        {district && <Step key={district} label={t('areas.city')} parent={district} name="id" taken={chosen} />}
        <SubmitButton block size="lg" disabled={!district}>{t('common.add')}</SubmitButton>
      </ActionForm>
    </Sheet>
  )
}

function AreaList({ city, chosen, onDone }: { city: string; chosen: string[]; onDone: () => void }) {
  const t = useT()
  const places = usePlaces(city)
  const [find, setFind] = useState('')
  const [picked, setPicked] = useState<string[]>([])
  if (places === undefined) return <p role="status" className="py-6 text-ink-soft">{t('common.loading')}</p>
  if (places === null) return <p role="alert" className="py-6 font-medium text-danger">{t('areas.loadFailed')}</p>
  const free = places.filter((p) => !chosen.includes(p.id))
  const shown = free.filter((p) => p.name.toLowerCase().includes(find.trim().toLowerCase()))
  return (
    <ActionForm action={addAreas} onDone={onDone}>
      {picked.map((id) => <input key={id} type="hidden" name="id" value={id} />)}
      {free.length > 8 && <Field label={t('areas.search')} type="search" value={find} onChange={(e) => setFind(e.currentTarget.value)} autoComplete="off" />}
      <ul className="my-3 max-h-[45dvh] divide-y divide-line overflow-y-auto">
        {shown.map((p) => <li key={p.id}><CheckField label={p.name} checked={picked.includes(p.id)} onChange={(e) => { const on = e.currentTarget.checked; setPicked((all) => (on ? [...all, p.id] : all.filter((x) => x !== p.id))) }} /></li>)}
      </ul>
      {shown.length === 0 && <p className="pb-4 text-ink-soft">{t('areas.nothingHere')}</p>}
      <SubmitButton block size="lg" disabled={picked.length === 0}>{t('areas.addPicked', { n: picked.length })}</SubmitButton>
    </ActionForm>
  )
}

/** The areas of one city, to search and tick. */
export function AreaSheet({ trigger, city, chosen }: { trigger: ReactNode; city: string; chosen: string[] }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  return <Sheet title={t('areas.addArea')} trigger={trigger} open={open} onOpenChange={setOpen}><AreaList city={city} chosen={chosen} onDone={() => setOpen(false)} /></Sheet>
}
