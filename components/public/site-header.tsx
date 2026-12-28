'use client'
import { ChevronDown } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Air } from '@/components/art/scene'
import { useT } from '@/lib/i18n/client'
import { cn } from '@/lib/utils'
import type { NavLink } from './nav-sheet'
import { NavTiles } from './nav-tiles'

/** The header of both websites: a bar that floats over the sky of the page. On wide screens the first pages stand in it and a menu with pictures opens below; on phones that menu is the sheet of `NavSheet`. */
export function SiteHeader({ brand, links, menu, tools, below }: { brand: ReactNode; /** In the bar itself. */ links: NavLink[]; /** In the menu with pictures, which holds what the bar has no room for. */ menu: NavLink[]; tools: ReactNode; below?: ReactNode }) {
  const t = useT()
  const path = usePathname()
  const [open, setOpen] = useState<string | null>(null)
  const shown = open === path
  const box = useRef<HTMLElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!shown) return
    const out = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(null) }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(null); button.current?.focus() } }
    document.addEventListener('pointerdown', out); document.addEventListener('keydown', key)
    return () => { document.removeEventListener('pointerdown', out); document.removeEventListener('keydown', key) }
  }, [shown])
  return (
    <>
      <Air as="div" part="head" className="head-sky pointer-events-none absolute inset-x-0 -z-10 h-44 print:hidden">{null}</Air>
      <header ref={box} className="pointer-events-none sticky top-0 z-30 px-2.5 pt-2.5 pb-2 sm:px-4 lg:pt-4 print:hidden">
        <div className="site-pill pointer-events-auto relative mx-auto flex max-w-7xl items-center gap-2 border border-line bg-surface py-2 pr-2 pl-4 shadow-lift lg:gap-3 lg:pl-6">
          <Link href="/" className="mr-auto flex min-h-11 min-w-0 items-center lg:mr-3">{brand}</Link>
          <nav aria-label={t('common.menu')} className="mr-auto hidden shrink-0 lg:block">
            <ul className="flex items-center">
              {links.map((l, i) => { const on = path === l.href; return <li key={l.href} className={i > 2 ? 'hidden 2xl:block' : i > 0 ? 'hidden xl:block' : undefined}><Link href={l.href} prefetch={i === 0 ? undefined : false} aria-current={on ? 'page' : undefined} className={cn('inline-flex min-h-11 items-center rounded-full px-3.5 font-semibold whitespace-nowrap transition-colors', on ? 'bg-accent-soft text-accent-text' : 'hover:bg-sunken')}>{l.label}</Link></li> })}
              <li><button ref={button} type="button" aria-expanded={shown} aria-controls="site-menu" onClick={() => setOpen(shown ? null : path)} className={cn('inline-flex min-h-11 items-center gap-1.5 rounded-full px-3.5 font-semibold transition-colors', shown ? 'bg-ink text-ground' : 'hover:bg-sunken')}>{t('common.menu')}<ChevronDown className={cn('size-4 transition-transform', shown && 'rotate-180')} aria-hidden /></button></li>
            </ul>
          </nav>
          {tools}
          {shown && <div id="site-menu" className="notice-in absolute inset-x-0 top-[calc(100%+0.625rem)] hidden max-h-[calc(100dvh-8rem)] overflow-y-auto rounded-xl border border-line bg-ground p-5 shadow-lift lg:block"><NavTiles wide links={menu} onGo={() => setOpen(null)} /></div>}
        </div>
        {below && <div className="pointer-events-auto mx-auto mt-2 max-w-7xl overflow-hidden rounded-xl shadow-lift empty:hidden">{below}</div>}
      </header>
    </>
  )
}
