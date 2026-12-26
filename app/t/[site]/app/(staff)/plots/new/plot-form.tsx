'use client'
import { useState } from 'react'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { Field, SelectField, TextField } from '@/components/forms/field'
import { PlotScene } from '@/components/plot/plot-scene'
import { formatArea, toSqm } from '@/lib/domain/area'
import { formatRupees, plotPricePaise, rupeesToPaise } from '@/lib/domain/money'
import { FACINGS, type Scenery } from '@/lib/domain/types'
import { useT } from '@/lib/i18n/client'
import type { AreaOption } from '@/lib/server/plot-options'
import { createDraftPlot, updatePlot } from '@/lib/server/plots'

/** What the form starts with when a plot is edited. Lengths are in feet. */
export type PlotStart = { id: string; landLocked: boolean; area: string; unit: string; size: string; rate: string; front: string; depth: string; road: string; facing: string; description: string }

const FT = 0.3048

export function PlotForm({ areas, scenery, start }: { areas: AreaOption[]; scenery: Scenery; start?: PlotStart }) {
  const t = useT()
  const locked = start?.landLocked
  const [area, setArea] = useState(areas.find((a) => a.id === start?.area) ?? areas[0]!)
  const [unitId, setUnitId] = useState<string | null>(start?.unit ?? null)
  const [size, setSize] = useState(start?.size ?? '')
  const [rate, setRate] = useState(start?.rate ?? '')
  const [front, setFront] = useState(start?.front ?? '')
  const [depth, setDepth] = useState(start?.depth ?? '')
  const [road, setRoad] = useState(start?.road ?? '')
  const unit = area.units.find((u) => u.id === unitId) ?? area.units.find((u) => u.isDefault) ?? area.units[0]!
  const cities = [...new Set(areas.map((a) => a.city))]
  const [f, d, r] = [Number(front), Number(depth), Number(road)]
  const priced = Number(size) > 0 && Number(rate) > 0 && Number(size) * Number(rate) < 1e12

  return (
    <ActionForm action={start ? updatePlot : createDraftPlot} className="space-y-5">
      {start && <input type="hidden" name="plot" value={start.id} />}
      {locked && <p className="rounded-md bg-sunken px-4 py-3">{t('plots.landLocked')}</p>}
      <SelectField label={t('plots.area')} name="area" disabled={locked} value={area.id} onChange={(e) => { setArea(areas.find((a) => a.id === e.target.value)!); setUnitId(null) }}>
        {cities.map((c) => <optgroup key={c} label={c}>{areas.filter((a) => a.city === c).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</optgroup>)}
      </SelectField>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t('plot.fact.size')} name="size" type="number" disabled={locked} inputMode="decimal" step="any" min="0" required value={size} onChange={(e) => setSize(e.target.value)} />
        <SelectField label={t('plots.unit')} name="unit" disabled={locked} value={unit.id} onChange={(e) => setUnitId(e.target.value)}>
          {area.units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
        </SelectField>
      </div>
      <Field label={t('plots.rate', { unit: unit.name })} name="rate" type="number" inputMode="decimal" step="any" min="0" required value={rate} onChange={(e) => setRate(e.target.value)} />
      {priced && (
        <p className="tnum rounded-md bg-sunken px-4 py-3" role="status">
          <span className="block text-base text-ink-soft">{t('plots.price')}</span>
          <span className="block text-2xl font-bold">{formatRupees(plotPricePaise(Number(size), rupeesToPaise(Number(rate))))}</span>
          <span className="block text-base text-ink-soft">{formatArea(toSqm(Number(size), { sqmFactor: unit.factor }), { sqmFactor: 1, nameEn: t('unit.sqm') })}</span>
        </p>
      )}
      <div className="grid grid-cols-3 gap-3">
        <Field label={t('plots.front')} name="front" type="number" inputMode="decimal" step="any" min="0" value={front} onChange={(e) => setFront(e.target.value)} />
        <Field label={t('plots.depth')} name="depth" type="number" inputMode="decimal" step="any" min="0" value={depth} onChange={(e) => setDepth(e.target.value)} />
        <Field label={t('plots.road')} name="road" type="number" inputMode="decimal" step="any" min="0" value={road} onChange={(e) => setRoad(e.target.value)} />
      </div>
      <p className="-mt-3 text-base text-ink-soft">{t('plots.feet')}</p>
      {f > 0 && d > 0 && (
        <PlotScene
          frontM={f * FT} depthM={d * FT} roadM={r > 0 ? r * FT : null} scenery={scenery} className="aspect-[4/3] w-full rounded-lg"
          labels={{ front: t('unit.ft', { n: f }), depth: t('unit.ft', { n: d }), road: r > 0 ? t('plot.road', { n: r }) : null, alt: t('plots.preview') }}
        />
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
