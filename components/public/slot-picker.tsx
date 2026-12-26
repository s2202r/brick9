'use client'
import { useState } from 'react'
import { byDay, type Slot } from '@/lib/domain/slots'
import { showDate } from '@/lib/domain/time'
import { showTime } from '@/lib/domain/visits'
import { useT } from '@/lib/i18n/client'
import { cn } from '@/lib/utils'

const choice = 'press relative flex min-h-12 cursor-pointer items-center justify-center rounded-md border-2 bg-surface px-3 text-center leading-tight font-semibold has-checked:border-accent has-checked:bg-accent-soft has-checked:text-accent-text has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent-text'

/** A day, then a time. A full time says only that it is full. */
export function SlotPicker({ slots, onPick }: { slots: Slot[]; onPick?: (slot: Slot | null) => void }) {
  const t = useT()
  const days = byDay(slots)
  const [date, setDate] = useState(days.find((d) => !d.full)?.date ?? days[0]?.date ?? '')
  const day = days.find((d) => d.date === date)
  return (
    <div className="space-y-5">
      <fieldset className="min-w-0">
        <legend className="mb-2 font-medium">{t('book.day')}</legend>
        <div className="-mx-4 flex snap-x scroll-px-4 gap-2 overflow-x-auto px-4 pb-2">
          {days.map((d) => (
            <label key={d.date} className={cn(choice, 'tnum shrink-0 snap-start', d.full ? 'border-line text-ink-soft' : 'border-line')}>
              <input type="radio" name="date" value={d.date} checked={d.date === date} onChange={() => { setDate(d.date); onPick?.(null) }} className="sr-only" />
              <span>{showDate(d.date, t.lang).replace(/,? \d{4}$/, '')}{d.full && <span className="block text-base font-normal">{t('book.full')}</span>}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="min-w-0">
        <legend className="mb-2 font-medium">{t('book.time')}</legend>
        <div className="grid grid-cols-2 gap-2">
          {day?.slots.map((s) => (
            <label key={`${s.id}:${date}`} className={cn(choice, 'tnum min-h-14', s.full ? 'cursor-not-allowed border-line bg-sunken! text-ink-soft' : 'border-line')}>
              <input type="radio" name="slot" value={s.id} required disabled={s.full} onChange={() => onPick?.(s)} className="sr-only" />
              <span>{showTime(s.from)} – {showTime(s.to)}{s.full && <span className="block text-base font-normal">{t('book.full')}</span>}</span>
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  )
}
