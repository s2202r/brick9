'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export type NavItem = { href: string; label: string; icon: ReactNode; primary?: boolean }

/** A floating bar on phones, a side rail on wide screens. Pages reached through the menu, the last item, light it up. */
export function BottomNav({ items, label, brand, active }: { items: NavItem[]; label: string; brand: string; active?: string }) {
  const path = usePathname()
  const best = active ?? items.map((i) => i.href).filter((h) => path === h || (h !== '/app' && path.startsWith(`${h}/`))).sort((a, b) => b.length - a.length)[0] ?? items.at(-1)?.href
  return (
    <nav aria-label={label} className="fixed inset-x-3 bottom-[max(env(safe-area-inset-bottom),0.75rem)] z-20 mx-auto max-w-lg rounded-xl border border-line bg-surface shadow-lift lg:inset-x-auto lg:inset-y-0 lg:left-0 lg:mx-0 lg:w-60 lg:rounded-none lg:border-y-0 lg:border-l-0 lg:px-3 lg:pt-8 lg:shadow-none">
      <p className="wide mb-6 hidden px-3 text-2xl leading-tight font-extrabold lg:block">{brand}</p>
      <ul className="flex px-1.5 lg:flex-col lg:gap-1 lg:px-0">
        {items.map((item) => {
          const current = item.href === best
          return (
            <li key={item.href} className="min-w-0 flex-1">
              <Link
                href={item.href}
                aria-current={current ? 'page' : undefined}
                className={cn(
                  'press flex min-h-[4.25rem] flex-col items-center justify-center gap-0.5 px-0.5 text-center text-[0.8125rem] leading-tight font-medium text-ink-soft lg:min-h-12 lg:flex-row lg:justify-start lg:gap-3 lg:rounded-md lg:px-3 lg:text-left lg:text-[1.0625rem]',
                  current && 'font-bold text-accent-text lg:bg-accent-soft',
                )}
              >
                <span className={cn('grid h-8 w-14 place-items-center rounded-full transition-colors duration-200 lg:w-8 [&_svg]:size-6', item.primary ? 'w-11 rounded-md bg-accent text-on-accent' : current && 'bg-accent-soft')}>{item.icon}</span>
                <span className="max-w-full wrap-break-word">{item.label}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
