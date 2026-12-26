'use client'
import { useState } from 'react'
import { Field, SelectField } from '@/components/forms/field'
import { toSqm, fromSqm } from '@/lib/domain/area'
import { useT } from '@/lib/i18n/client'

/** Between the units of the broker's own city, as the platform's admin entered them. */
export function AreaConverter({ units }: { units: { name: string; factor: number }[] }) {
  const t = useT()
  const [size, setSize] = useState('100')
  const [from, setFrom] = useState(0)
  const n = Number(size)
  const good = size !== '' && Number.isFinite(n) && n > 0 && n <= 1e9
  const sqm = good ? toSqm(n, { sqmFactor: units[from]!.factor }) : 0
  const show = (v: number) => v.toLocaleString('en-IN', { maximumFractionDigits: v >= 1000 ? 1 : v >= 10 ? 2 : 4 })
  return (
    <div className="card lit rounded-xl p-5 sm:p-7">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('tool.size')} type="number" inputMode="decimal" min={0} step="any" value={size} onChange={(e) => setSize(e.target.value)} />
        <SelectField label={t('tool.unit')} value={from} onChange={(e) => setFrom(Number(e.target.value))}>{units.map((u, i) => <option key={u.name} value={i}>{u.name}</option>)}</SelectField>
      </div>
      <dl aria-live="polite" className="mt-6 grid gap-3 sm:grid-cols-2">
        {units.map((u, i) => i !== from && (
          <div key={u.name} className="rounded-lg bg-sunken p-4"><dt className="text-ink-soft">{u.name}</dt><dd className="tnum wide mt-1 text-3xl leading-none font-extrabold wrap-anywhere">{good ? show(fromSqm(sqm, { sqmFactor: u.factor })) : '–'}</dd></div>
        ))}
      </dl>
    </div>
  )
}
