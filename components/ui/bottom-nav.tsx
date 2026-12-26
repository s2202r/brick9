'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export type NavItem = { href: string; label: string; icon: ReactNode; primary?: boolean }

/** Bottom bar on phones, side rail on wide screens. */
export function BottomNav({ items, label, brand, active }: { items: NavItem[]; label: string; brand: string; active?: string }) {
  const path = usePathname()
  const best = active ?? items.map((i) => i.href).filter((h) => path === h || path.startsWith(`${h}/`)).sort((a, b) => b.length - a.length)[0]
  return (
    <nav aria-label={label} className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:inset-y-0 lg:right-auto lg:w-56 lg:border-t-0 lg:border-r lg:px-3 lg:pt-8">
      <p className="mb-6 hidden px-3 text-xl leading-tight font-bold lg:block">{brand}</p>
      <ul className="mx-auto flex max-w-xl lg:flex-col lg:gap-1">
        {items.map((item) => {
          const current = item.href === best
          return (
            <li key={item.href} className="flex-1">
              <Link
                href={item.href}
                aria-current={current ? 'page' : undefined}
                className={cn(
                  'relative flex min-h-16 flex-col items-center justify-center gap-1 px-1 text-center text-[0.8125rem] leading-tight font-medium text-ink-soft lg:min-h-12 lg:flex-row lg:justify-start lg:gap-3 lg:rounded-md lg:px-3 lg:text-left lg:text-[1.0625rem] [&_svg]:size-6',
                  current && 'font-semibold text-accent-text lg:bg-accent-soft',
                )}
              >
                {item.primary ? <span className="grid size-9 place-items-center rounded-md bg-accent text-on-accent lg:size-8">{item.icon}</span> : item.icon}
                <span>{item.label}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
