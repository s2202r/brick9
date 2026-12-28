'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'
import { Air } from '@/components/art/scene'
import { Skyline } from '@/components/art/skyline'
import { cn } from '@/lib/utils'

export type NavItem = { href: string; label: string; icon: ReactNode; primary?: boolean }
export type NavGroup = { title: string; items: NavItem[] }

/** A floating bar on phones, a side rail on wide screens, where `groups` lists every other screen too. Pages reached through the menu, the last item, light it up. */
export function BottomNav({ items, label, brand, active, groups = [], foot }: { items: NavItem[]; label: string; brand: ReactNode; active?: string; groups?: NavGroup[]; foot?: ReactNode }) {
  const path = usePathname()
  const best = active ?? [...items, ...groups.flatMap((g) => g.items)].map((i) => i.href).filter((h) => path === h || (h !== '/app' && path.startsWith(`${h}/`))).sort((a, b) => b.length - a.length)[0] ?? items.at(-1)?.href
  // On a phone only the bar is there, so its last item stands for everything behind it.
  const barBest = items.some((i) => i.href === best) ? best : items.at(-1)?.href
  return (
    <nav aria-label={label} className="dusk fixed inset-x-3 bottom-[max(env(safe-area-inset-bottom),0.75rem)] z-20 mx-auto max-w-lg rounded-xl border border-line bg-surface shadow-lift lg:inset-x-auto lg:inset-y-0 lg:left-0 lg:mx-0 lg:w-68 lg:rounded-none lg:border-y-0 lg:flex lg:flex-col lg:border-l-0 lg:shadow-none">
      <Air part="head" as="div" className="sky wide relative isolate hidden min-h-32 overflow-hidden px-6 pt-6 pb-12 text-2xl leading-tight font-extrabold lg:block"><Skyline name="rail" className="absolute inset-x-0 bottom-0 -z-10 h-14 w-full" />{brand}</Air>
      <div className="lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:px-3 lg:pt-4 lg:pb-6">
      <ul className="flex px-1.5 lg:flex-col lg:gap-1 lg:px-0">
        {items.map((item) => {
          const current = item.href === barBest
          return (
            <li key={item.href} className="min-w-0 flex-1">
              <Link
                href={item.href}
                aria-current={current ? 'page' : undefined}
                className={cn(
                  'press flex min-h-[4.25rem] flex-col items-center justify-center gap-0.5 px-0.5 text-center text-[0.75rem] leading-tight font-medium text-ink-soft lg:min-h-12 lg:flex-row lg:justify-start lg:gap-3 lg:rounded-md lg:px-3 lg:text-left lg:text-[1rem]',
                  current && 'font-bold text-accent-text lg:bg-accent lg:text-on-accent lg:shadow-soft',
                  // On a wide screen the page itself is in the rail, so "Menu" need not stand for it.
                  current && item.href !== best && groups.length > 0 && 'lg:bg-transparent lg:font-medium lg:text-ink-soft lg:shadow-none',
                )}
              >
                <span className={cn('grid h-8 w-14 place-items-center rounded-full transition-colors duration-200 lg:w-8 [&_svg]:size-6', item.primary ? 'w-11 rounded-md bg-accent text-on-accent' : current && 'bg-accent-soft lg:bg-transparent', !item.primary && current && item.href !== best && groups.length > 0 && 'lg:bg-transparent')}>{item.icon}</span>
                <span className="max-w-full wrap-break-word">{item.label}</span>
              </Link>
            </li>
          )
        })}
      </ul>
      {groups.map((g) => (
        <section key={g.title} className="mt-6 hidden lg:block">
          <h2 className="px-3 pb-1 text-base font-semibold text-ink-soft">{g.title}</h2>
          <ul>
            {g.items.map((i) => (
              <li key={i.href}><Link href={i.href} aria-current={i.href === best ? 'page' : undefined} className={cn('flex min-h-11 items-center gap-3 rounded-md px-3 leading-tight font-medium hover:bg-sunken [&_svg]:size-5 [&_svg]:shrink-0', i.href === best ? 'bg-accent font-bold text-on-accent hover:bg-accent' : 'text-ink [&_svg]:text-ink-soft')}>{i.icon}{i.label}</Link></li>
            ))}
          </ul>
        </section>
      ))}
      </div>
      {foot && <div className="hidden border-t border-line p-3 lg:block">{foot}</div>}
    </nav>
  )
}
