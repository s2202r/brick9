'use client'
import { useState } from 'react'
import { Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PlotOutline } from '@/components/plot/plot-outline'
import { useT } from '@/lib/i18n/client'

export function PlotActions({ size, already }: { size: string; already: string[] }) {
  const t = useT()
  const [added, setAdded] = useState(false)
  const chosen = added ? [...already, size] : already
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <ul className="flex gap-1" aria-label={t('tray.title')}>
          {[0, 1, 2].map((i) => (
            <li key={i}><PlotOutline className="size-11" state={chosen[i] ? 'selected' : 'empty'} label={chosen[i]} /></li>
          ))}
        </ul>
        <p className="leading-snug">
          <span className="block font-semibold">{t('tray.title')}</span>
          <span className="tnum block text-base text-ink-soft" aria-live="polite">{t('tray.count', { n: chosen.length })}</span>
        </p>
        {added && <Button variant="quiet" size="sm" className="ml-auto" onClick={() => setAdded(false)}>{t('plot.remove')}</Button>}
      </div>
      {added ? (
        <Button block size="lg">{t('tray.book')}</Button>
      ) : (
        <Button block size="lg" onClick={() => setAdded(true)}>{t('plot.addToVisit')}</Button>
      )}
      <span className="sr-only" role="status">{added && <><Check />{t('plot.added')}</>}</span>
    </div>
  )
}
