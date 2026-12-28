'use client'
import { SlidersHorizontal } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Sheet } from '@/components/ui/sheet'
import { useT } from '@/lib/i18n/client'
import { cn } from '@/lib/utils'
import { useTray } from './tray'

/** The filters on a phone: a button that floats above the bottom bar, and above the chosen plots when there are any. Closes itself when a search is sent. */
export function FilterSheet({ count, children }: { count: number; children: ReactNode }) {
  const t = useT()
  const chosen = useTray().length > 0
  const [open, setOpen] = useState(false)
  return (
    <Sheet title={t('find.filters')} open={open} onOpenChange={setOpen} trigger={
      <button type="button" className={cn('press fixed left-1/2 z-10 inline-flex min-h-12 -translate-x-1/2 items-center gap-2 rounded-full bg-ink px-5 font-semibold text-ground shadow-lift transition-[bottom] duration-200 lg:hidden',
        chosen ? 'bottom-[calc(10.25rem+env(safe-area-inset-bottom))] sm:bottom-[calc(5.5rem+env(safe-area-inset-bottom))]' : 'bottom-[calc(5.5rem+env(safe-area-inset-bottom))] sm:bottom-[calc(1rem+env(safe-area-inset-bottom))]')}>
        <SlidersHorizontal className="size-5" aria-hidden />{count > 0 ? t('find.filtersOn', { n: count }) : t('find.filters')}
      </button>
    }>
      <div onSubmit={() => setOpen(false)}>{children}</div>
    </Sheet>
  )
}
