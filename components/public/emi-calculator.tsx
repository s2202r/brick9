'use client'
import { useState } from 'react'
import { Field } from '@/components/forms/field'
import { emi } from '@/lib/domain/emi'
import { formatPriceShort } from '@/lib/domain/money'
import { useT } from '@/lib/i18n/client'

const LIMITS = { lakh: [1, 500, 1], rate: [5, 20, 0.05], years: [1, 30, 1] } as const

/** Plain arithmetic on the visitor's own numbers. Nothing is sent anywhere. */
export function EmiCalculator() {
  const t = useT()
  const [v, setV] = useState({ lakh: '30', rate: '8.5', years: '20' })
  const result = emi(Math.round(Number(v.lakh || NaN) * 10_000_000), Number(v.rate || NaN), Math.round(Number(v.years || NaN) * 12))
  const money = (paise: number) => `₹${Math.round(paise / 100).toLocaleString('en-IN')}`
  const short = (paise: number) => formatPriceShort(paise, { lakh: t('unit.lakh'), crore: t('unit.crore') })
  const share = result ? Math.round(((result.total - result.interest) / result.total) * 100) : 0
  return (
    <div className="card lit grid overflow-hidden rounded-xl lg:grid-cols-2">
      <div className="space-y-6 p-5 sm:p-7">
        {(['lakh', 'rate', 'years'] as const).map((k) => {
          const [min, max, step] = LIMITS[k]
          return (
            <div key={k}>
              <Field label={t(`tool.${k}`)} type="number" inputMode="decimal" min={0} step="any" value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
              <input type="range" aria-label={t(`tool.${k}`)} min={min} max={max} step={step} value={Number(v[k]) || min} onChange={(e) => setV({ ...v, [k]: e.target.value })} className="mt-1 h-11 w-full accent-accent" />
            </div>
          )
        })}
      </div>
      <div aria-live="polite" className="grid-field flex flex-col justify-center bg-night p-6 text-on-night sm:p-9">
        {!result ? <p className="text-lg text-on-night-soft">{t('tool.badNumbers')}</p> : (
          <>
            <p className="text-lg text-on-night-soft">{t('tool.monthly')}</p>
            <p className="tnum wide mt-1 text-5xl leading-none font-extrabold wrap-anywhere">{money(result.monthly)}</p>
            <div aria-hidden className="mt-8 flex h-4 gap-0.5 overflow-hidden rounded-full"><span className="bg-accent-text" style={{ width: `${share}%` }} /><span className="flex-1 bg-warning" /></div>
            <dl className="tnum mt-5 space-y-2 text-lg">
              <div className="flex items-center justify-between gap-4"><dt className="flex items-center gap-2"><span aria-hidden className="size-3 rounded-full bg-accent-text" />{t('tool.loan')}</dt><dd className="font-bold">{short(result.total - result.interest)}</dd></div>
              <div className="flex items-center justify-between gap-4"><dt className="flex items-center gap-2"><span aria-hidden className="size-3 rounded-full bg-warning" />{t('tool.interest')}</dt><dd className="font-bold">{short(result.interest)}</dd></div>
              <div className="flex items-center justify-between gap-4 border-t border-line-strong pt-2"><dt>{t('tool.total')}</dt><dd className="font-bold">{short(result.total)}</dd></div>
            </dl>
          </>
        )}
      </div>
    </div>
  )
}
