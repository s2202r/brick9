'use client'
import { SlidersHorizontal } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Sheet } from '@/components/ui/sheet'
import { useT } from '@/lib/i18n/client'

/** The filters on a phone. Closes itself when a search is sent. */
export function FilterSheet({ count, children }: { count: number; children: ReactNode }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  return (
    <Sheet title={t('find.filters')} open={open} onOpenChange={setOpen} trigger={<Button variant="secondary" size="sm" className="lg:hidden"><SlidersHorizontal />{count > 0 ? t('find.filtersOn', { n: count }) : t('find.filters')}</Button>}>
      <div onSubmit={() => setOpen(false)}>{children}</div>
    </Sheet>
  )
}
