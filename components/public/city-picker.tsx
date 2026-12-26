'use client'
import { Check, MapPin } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { Sheet } from '@/components/ui/sheet'
import { useT } from '@/lib/i18n/client'
import { cn } from '@/lib/utils'
import { barItem } from './site-bar'

/** Drawn only when the tenant sells in two or more cities: in the header, or in the bottom bar of a phone. */
export function CityPicker({ cities, current, bar }: { cities: { slug: string; name: string }[]; current: string; bar?: boolean }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  // The page around it stays put between screens, so the address and the last tap decide, not only the server.
  const first = usePathname().split('/')[1]
  const [picked, setPicked] = useState(current)
  const here = cities.find((c) => c.slug === first)?.slug ?? picked
  if (here !== picked) setPicked(here)
  const name = cities.find((c) => c.slug === here)?.name ?? ''
  return (
    <Sheet title={t('find.city')} open={open} onOpenChange={setOpen} trigger={
      <button type="button" className={bar ? barItem : 'press inline-flex min-h-11 min-w-0 items-center gap-1.5 rounded-full border border-line bg-surface px-4 font-medium max-sm:hidden'}><MapPin className={bar ? undefined : 'size-5 shrink-0 text-accent-text'} aria-hidden /><span className="sr-only">{t('find.city')}: </span><span className="max-w-full truncate">{name}</span></button>
    }>
      <ul className="space-y-2 pb-2">
        {cities.map((c) => {
          const on = c.slug === here
          return (
            <li key={c.slug}>
              <Link href={`/${c.slug}`} aria-current={on ? 'true' : undefined} onClick={() => { document.cookie = `city=${c.slug}; path=/; max-age=31536000; samesite=lax`; setPicked(c.slug); setOpen(false) }}
                className={cn('press flex min-h-14 items-center justify-between rounded-lg border-2 bg-surface px-4 text-lg font-semibold', on ? 'border-accent text-accent-text' : 'border-transparent')}>
                {c.name}{on && <Check className="size-5" aria-hidden />}
              </Link>
            </li>
          )
        })}
      </ul>
    </Sheet>
  )
}
