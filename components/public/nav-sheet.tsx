'use client'
import { ChevronRight, Menu } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { ModeButton } from '@/components/ui/mode'
import { Sheet } from '@/components/ui/sheet'
import { useT } from '@/lib/i18n/client'
import { cn } from '@/lib/utils'
import { barItem, hasOwnBar } from './site-bar'

export type NavLink = { href: string; label: string }

/** The header's links on small screens. On a phone the button stands in the bottom bar (`bar`), and in the header only where that bar is away. */
export function NavSheet({ links, bar }: { links: NavLink[]; bar?: boolean }) {
  const t = useT()
  const path = usePathname()
  const [open, setOpen] = useState(false)
  return (
    <Sheet title={t('common.menu')} open={open} onOpenChange={setOpen} trigger={bar
      ? <button type="button" className={barItem}><Menu aria-hidden /><span className="max-w-full truncate">{t('common.menu')}</span></button>
      : <button type="button" aria-label={t('common.menu')} className={cn('press grid size-11 shrink-0 place-items-center rounded-full border border-line bg-surface text-ink lg:hidden', !hasOwnBar(path) && 'max-sm:hidden')}><Menu className="size-5" aria-hidden /></button>}>
      <ul className="panel mb-2">{links.map((l) => <li key={l.href}><Link href={l.href} onClick={() => setOpen(false)} className="flex min-h-14 items-center justify-between gap-4 text-lg font-semibold">{l.label}<ChevronRight className="text-ink-soft" aria-hidden /></Link></li>)}</ul>
      <ModeButton words className="mb-4 w-full" />
    </Sheet>
  )
}
