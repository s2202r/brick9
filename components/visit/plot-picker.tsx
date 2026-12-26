'use client'
import { useState } from 'react'
import { PlotOutline } from '@/components/plot/plot-outline'
import { t } from '@/lib/i18n'
import { cn } from '@/lib/utils'

export type PlotChoice = { id: string; code: string; detail: string; size: string }

/** Up to three plots. Choosing one fills in its boundary. */
export function PlotPicker({ plots, chosen, legend, max = 3 }: { plots: PlotChoice[]; chosen: string[]; legend: string; max?: number }) {
  const [picked, setPicked] = useState(chosen)
  return (
    <fieldset>
      <legend className="mb-1 font-medium">{legend}</legend>
      <ul className="divide-y divide-line border-y border-line">
        {plots.map((p) => {
          const on = picked.includes(p.id)
          const full = !on && picked.length >= max
          return (
            <li key={p.id}>
              <label className={cn('flex min-h-16 cursor-pointer items-center gap-4 py-2 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-accent-text', full && 'cursor-default opacity-55')}>
                <input type="checkbox" name="plots" value={p.id} checked={on} disabled={full} className="sr-only" onChange={() => setPicked(on ? picked.filter((x) => x !== p.id) : [...picked, p.id])} />
                <PlotOutline state={on ? 'selected' : 'empty'} label={p.size} />
                <span className="leading-snug"><span className="block font-semibold">{p.code}</span><span className="tnum block text-ink-soft">{p.detail}</span></span>
              </label>
            </li>
          )
        })}
      </ul>
      <p className="tnum mt-1 text-base text-ink-soft" role="status">{t('tray.count', { n: picked.length })}</p>
    </fieldset>
  )
}
