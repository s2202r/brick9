'use client'
import { Menu } from 'lucide-react'
import { usePathname } from 'next/navigation'
import { useState, type ReactNode } from 'react'
import { ModeButton } from '@/components/ui/mode'
import { Sheet } from '@/components/ui/sheet'
import { useT } from '@/lib/i18n/client'
import { cn } from '@/lib/utils'
import { NavTiles } from './nav-tiles'
import { barItem, hasOwnBar } from './site-bar'

export type NavLink = { href: string; label: string }

/** The header's links on small screens. On a phone the button stands in the bottom bar (`bar`), and in the header only where that bar is away. `alone` is for a website without such a bar. `out` is the button to log out. */
export function NavSheet({ links, bar, alone, out }: { links: NavLink[]; bar?: boolean; alone?: boolean; out?: ReactNode }) {
  const t = useT()
  const path = usePathname()
  const [open, setOpen] = useState(false)
  // Logging out may lead to the page already shown. Then nothing else would close the menu.
  const [had, setHad] = useState(!!out)
  if (had !== !!out) { setHad(!!out); setOpen(false) }
  return (
    <Sheet title={t('common.menu')} open={open} onOpenChange={setOpen} trigger={bar
      ? <button type="button" className={barItem}><Menu aria-hidden /><span className="max-w-full truncate">{t('common.menu')}</span></button>
      : <button type="button" aria-label={t('common.menu')} className={cn('press grid size-11 shrink-0 place-items-center rounded-full border border-line bg-surface text-ink lg:hidden', !alone && !hasOwnBar(path) && 'max-sm:hidden')}><Menu className="size-5" aria-hidden /></button>}>
      <div className="mb-3"><NavTiles links={links} onGo={() => setOpen(false)} /></div>
      {out && <div className="mb-2">{out}</div>}
      <ModeButton words className="mb-4 w-full" />
    </Sheet>
  )
}
