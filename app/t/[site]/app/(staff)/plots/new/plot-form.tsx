'use client'
import { Building, Building2, Castle, Factory, HousePlus, Landmark, LandPlot, Layers, Store, Trees } from 'lucide-react'
import { useState } from 'react'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { CheckField, Field, SelectField, TextField } from '@/components/forms/field'
import { Hologram } from '@/components/art/hologram'
import { formatArea, toSqm } from '@/lib/domain/area'
import { formatRupees, plotPricePaise, rupeesToPaise } from '@/lib/domain/money'
import { traits } from '@/lib/domain/property'
import { FACINGS, FURNISHINGS, PROJECT_STAGES, PROPERTY_TYPES, UNIT_TYPES, type PropertyType } from '@/lib/domain/types'
import { useT } from '@/lib/i18n/client'
import type { AreaOption, ProjectOption } from '@/lib/server/plot-options'
import { createDraftPlot, updatePlot } from '@/lib/server/plots'

/** What the form starts with when a listing is edited. Lengths are in feet, the built-up area in square feet, money in rupees. */
export type PlotStart = {
  id: string; landLocked: boolean; area: string; unit: string; size: string; rate: string; front: string; depth: string; road: string; facing: string; description: string
  type: PropertyType; offer: 'sale' | 'rent'; deposit: string; maintenance: string; minMonths: string; price: string; priceTo: string; bedrooms: string; bathrooms: string; floorNo: string; floors: string; parking: string; furnishing: string; built: string
  name: string; developer: string; stage: string; unitTypes: PropertyType[]; unitCount: string; launchOn: string; possessionOn: string; project: string
}

const FT = 0.3048
const ICONS = { plot: LandPlot, house: HousePlus, villa: Castle, floor: Layers, apartment: Building2, farmhouse: Trees, shop: Store, office: Landmark, warehouse: Factory, project: Building } as const

export function PlotForm({ areas, projects, start, within }: { areas: AreaOption[]; projects: ProjectOption[]; start?: PlotStart; within?: string }) {
  const t = useT()
  const locked = start?.landLocked
  const parent = projects.find((p) => p.id === (start?.project || within))
  const [type, setType] = useState<PropertyType>(start?.type ?? 'plot')
  const [area, setArea] = useState(areas.find((a) => a.id === (start?.area ?? parent?.area)) ?? areas[0]!)
  const [unitId, setUnitId] = useState<string | null>(start?.unit ?? null)
  const [size, setSize] = useState(start?.size ?? '')
  const [rate, setRate] = useState(start?.rate ?? '')
  const [price, setPrice] = useState(start?.price ?? '')
  const [front, setFront] = useState(start?.front ?? '')
  const [depth, setDepth] = useState(start?.depth ?? '')
  const [road, setRoad] = useState(start?.road ?? '')
  const [offer, setOffer] = useState<'sale' | 'rent'>(start?.offer ?? 'sale')
  const is = traits(type)
  // A whole project is not let; its units are.
  const rent = offer === 'rent' && !is.project
  const byRate = is.byRate && !rent
  // The inside of a flat or shop is told in square feet, land in the unit people use there.
  const usual = is.carpet ? area.units.find((u) => Math.abs(u.factor - FT * FT) < 0.0001) : undefined
  const unit = area.units.find((u) => u.id === unitId) ?? usual ?? area.units.find((u) => u.isDefault) ?? area.units[0]!
  const cities = [...new Set(areas.map((a) => a.city))]
  const [f, d, r] = [Number(front), Number(depth), Number(road)]
  const total = byRate ? (Number(size) > 0 && Number(rate) > 0 && Number(size) * Number(rate) < 1e12 ? plotPricePaise(Number(size), rupeesToPaise(Number(rate))) : null) : Number(price) > 0 && Number(price) <= 1e12 ? rupeesToPaise(Number(price)) : null
  const number = { type: 'number', inputMode: 'decimal', step: 'any', min: '0' } as const
  const whole = { type: 'number', inputMode: 'numeric', step: '1', min: '1' } as const

  return (
    <ActionForm action={start ? updatePlot : createDraftPlot} className="space-y-6">
      {start && <input type="hidden" name="plot" value={start.id} />}
      {locked && <p className="rounded-md bg-sunken px-4 py-3">{t('plots.landLocked')}</p>}
      <fieldset disabled={locked}>
        <legend className="mb-2 font-medium">{t('plots.type')}</legend>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {PROPERTY_TYPES.map((x) => {
            const Icon = ICONS[x]
            return (
              <label key={x} className="press flex min-h-20 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-line bg-surface px-1 py-2 text-center text-base leading-tight font-semibold has-checked:border-accent has-checked:bg-accent-soft has-checked:text-accent-text has-disabled:cursor-default has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent-text">
                <input type="radio" name="type" value={x} checked={type === x} onChange={() => setType(x)} className="sr-only" /><Icon className="size-6" aria-hidden />{t(`type.${x}`)}
              </label>
            )
          })}
        </div>
      </fieldset>

      {locked && <input type="hidden" name="offer" value={offer} />}
      {!is.project && (
        <fieldset disabled={locked}>
          <legend className="mb-2 font-medium">{t('offer.ask')}</legend>
          <div className="grid grid-cols-2 gap-2">
            {(['sale', 'rent'] as const).map((x) => (
              <label key={x} className="press flex min-h-12 cursor-pointer items-center justify-center rounded-lg border-2 border-line bg-surface px-3 text-center font-semibold has-checked:border-accent has-checked:bg-accent-soft has-checked:text-accent-text has-disabled:cursor-default has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent-text">
                <input type="radio" name="offer" value={x} checked={offer === x} onChange={() => setOffer(x)} className="sr-only" />{t(x === 'rent' ? 'offer.rent' : 'offer.sale')}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {is.project ? (
        <>
          <Field label={t('spec.name')} name="name" required maxLength={120} autoComplete="off" defaultValue={start?.name} />
          <SelectField label={t('spec.stage')} name="stage" required defaultValue={start?.stage ?? ''} hint={t('plots.stageHelp')}>
            <option value="" disabled>{t('common.choose')}</option>
            {PROJECT_STAGES.map((x) => <option key={x} value={x}>{t(`stage.${x}`)}</option>)}
          </SelectField>
          <Field label={t('spec.developer')} name="developer" maxLength={120} autoComplete="off" defaultValue={start?.developer} />
          <fieldset>
            <legend className="font-medium">{t('spec.types')}</legend>
            <div className="grid grid-cols-2 sm:grid-cols-3">{UNIT_TYPES.map((x) => <CheckField key={x} name="unit_types" value={x} defaultChecked={start?.unitTypes.includes(x)} label={t(`type.${x}`)} />)}</div>
          </fieldset>
        </>
      ) : projects.length > 0 && (
        <SelectField label={t('spec.project')} name="project" defaultValue={start ? start.project : parent?.id ?? ''} hint={t('plots.projectHelp')}>
          <option value="">{t('plots.noProject')}</option>
          {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </SelectField>
      )}

      <SelectField label={t('plots.area')} name="area" disabled={locked} value={area.id} onChange={(e) => { setArea(areas.find((a) => a.id === e.target.value)!); setUnitId(null) }}>
        {cities.map((c) => <optgroup key={c} label={c}>{areas.filter((a) => a.city === c).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</optgroup>)}
      </SelectField>
      <div className="grid grid-cols-2 items-end gap-3">
        <Field label={t(is.project ? 'spec.projectLand' : is.carpet ? 'spec.carpet' : is.built ? 'spec.land' : 'plot.fact.size')} name="size" {...number} disabled={locked} required value={size} onChange={(e) => setSize(e.target.value)} />
        <SelectField label={t('plots.unit')} name="unit" disabled={locked} value={unit.id} onChange={(e) => setUnitId(e.target.value)}>
          {area.units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
        </SelectField>
      </div>
      {byRate
        ? <Field label={t('plots.rate', { unit: unit.name })} name="rate" {...number} required value={rate} onChange={(e) => setRate(e.target.value)} />
        : is.project
          ? <div className="grid grid-cols-2 items-end gap-3"><Field label={t('plots.priceFrom')} name="price" {...number} value={price} onChange={(e) => setPrice(e.target.value)} /><Field label={t('plots.priceTo')} name="price_to" {...number} defaultValue={start?.priceTo} /></div>
          : <Field label={t(rent ? 'plots.rentMonth' : 'plots.priceTotal')} name="price" {...number} required value={price} onChange={(e) => setPrice(e.target.value)} />}
      {is.project && <p className="-mt-4 text-base text-ink-soft">{t('plots.priceOptional')}</p>}
      {total !== null && (
        <p className="tnum rounded-lg bg-accent-soft px-4 py-3" role="status">
          <span className="block text-base text-ink-soft">{t(rent ? 'spec.rent' : 'plots.price')}</span>
          <span className="block text-2xl font-extrabold">{formatRupees(total)}</span>
          {Number(size) > 0 && <span className="block text-base text-ink-soft">{formatArea(toSqm(Number(size), { sqmFactor: unit.factor }), { sqmFactor: 1, nameEn: t('unit.sqm') })}</span>}
        </p>
      )}

      {rent && (
        <div className="grid grid-cols-2 items-end gap-3">
          <Field label={t('plots.deposit')} name="deposit" {...number} defaultValue={start?.deposit} />
          <Field label={t('plots.maintenance')} name="maintenance" {...number} defaultValue={start?.maintenance} />
          <Field label={t('spec.freeFrom')} name="possession_on" type="date" defaultValue={start?.possessionOn} />
          <Field label={t('plots.minMonths')} name="min_months" {...whole} max="120" defaultValue={start?.minMonths} />
        </div>
      )}

      {is.built && (
        <div className="grid grid-cols-2 items-end gap-3 sm:grid-cols-3">
          {is.bedrooms && <Field label={t('spec.bedrooms')} name="bedrooms" {...whole} max="50" defaultValue={start?.bedrooms} />}
          <Field label={t('spec.bathrooms')} name="bathrooms" {...whole} max="50" defaultValue={start?.bathrooms} />
          <Field label={t('plots.built')} name="built" {...number} defaultValue={start?.built} />
          {is.carpet && <Field label={t('spec.floor')} name="floor_no" {...whole} min="-5" max="200" defaultValue={start?.floorNo} />}
          <Field label={t('spec.floors')} name="floors" {...whole} max="200" defaultValue={start?.floors} />
          <Field label={t('spec.parking')} name="parking" {...whole} max="1000" defaultValue={start?.parking} />
          <SelectField label={t('spec.furnishing')} name="furnishing" defaultValue={start?.furnishing ?? ''}><option value="">{t('plots.unknown')}</option>{FURNISHINGS.map((x) => <option key={x} value={x}>{t(`furnish.${x}`)}</option>)}</SelectField>
        </div>
      )}
      {is.project && <Field label={t('spec.units')} name="unit_count" {...whole} max="100000" defaultValue={start?.unitCount} />}
      {!is.byRate && !rent && (
        <div className="grid grid-cols-2 items-end gap-3">
          {is.project && <Field label={t('spec.launch')} name="launch_on" type="date" defaultValue={start?.launchOn} />}
          <Field label={t('spec.possession')} name="possession_on" type="date" defaultValue={start?.possessionOn} />
        </div>
      )}

      <div>
        <div className="grid grid-cols-3 items-end gap-3">
          {is.land && <Field label={t('plots.front')} name="front" {...number} value={front} onChange={(e) => setFront(e.target.value)} />}
          {is.land && <Field label={t('plots.depth')} name="depth" {...number} value={depth} onChange={(e) => setDepth(e.target.value)} />}
          <Field label={t('plots.road')} name="road" {...number} value={road} onChange={(e) => setRoad(e.target.value)} />
        </div>
        <p className="mt-2 text-base text-ink-soft">{t('plots.feet')}</p>
      </div>
      {is.byRate && f > 0 && d > 0 && (
        <Hologram type="plot" code="new" frontM={f * FT} depthM={d * FT} roadM={r > 0 ? r * FT : null} labels={{ front: t('unit.ft', { n: f }), depth: t('unit.ft', { n: d }), road: r > 0 ? t('plot.road', { n: r }) : null }} alt={t('plots.preview')} className="aspect-[4/3] w-full rounded-lg" />
      )}
      <SelectField label={t('plot.fact.facing')} name="facing" defaultValue={start?.facing ?? ''}>
        <option value="">{t('plots.unknown')}</option>
        {FACINGS.map((x) => <option key={x} value={x}>{t(`facing.${x}`)}</option>)}
      </SelectField>
      <TextField label={t('plots.description')} name="description" maxLength={4000} defaultValue={start?.description} hint={t('plots.descriptionHelp')} />
      <SubmitButton block size="lg">{t(start ? 'common.save' : 'plots.saveDraft')}</SubmitButton>
    </ActionForm>
  )
}
