'use client'
import { Star } from 'lucide-react'
import { useState } from 'react'
import { STARS } from '@/lib/domain/quotes'
import { useT } from '@/lib/i18n/client'
import { cn } from '@/lib/utils'

/** Five radio buttons that look like stars. */
export function StarPicker({ value }: { value?: number }) {
  const t = useT()
  const [picked, setPicked] = useState(value ?? 0)
  return (
    <fieldset>
      <legend className="mb-1 font-medium">{t('review.stars')}</legend>
      <div className="flex gap-1">
        {STARS.map((n) => (
          <label key={n} className="press grid size-12 cursor-pointer place-items-center rounded-md text-accent-text has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent-text">
            <input type="radio" name="stars" value={n} required checked={picked === n} onChange={() => setPicked(n)} className="sr-only" aria-label={t('review.outOf', { n })} />
            <Star className={cn('size-9', n <= picked ? 'fill-current' : 'opacity-45')} aria-hidden />
          </label>
        ))}
      </div>
    </fieldset>
  )
}
