'use client'
import { House, Phone, Search, UserRound, Wrench } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import { CityPicker } from './city-picker'
import { NavSheet, type NavLink } from './nav-sheet'

/** A plot page has its own bar with the main action, and nothing should cover the booking form. There the header keeps the menu. */
export const hasOwnBar = (path: string) => /^\/book(\/|$)/.test(path) || /-p-\d+$/.test(path)

export const barItem = 'press flex h-15 w-full flex-col items-center justify-center gap-0.5 px-1 text-[0.75rem] leading-tight font-medium text-ink-soft [&_svg]:h-7 [&_svg]:w-12 [&_svg]:rounded-full [&_svg]:p-0.5'

/** On phones the way around stands at the bottom, under the thumb, and leaves the top to the dealer's name. */
export function SiteBar({ words, phone, property, city, cities, links, out }: { words: { menu: string; home: string; find: string; call: string; login: string }; phone: string | null; property: boolean; city?: string; cities: { slug: string; name: string }[]; links: NavLink[]; out?: React.ReactNode }) {
  const path = usePathname()
  if (hasOwnBar(path)) return null
  const link = (href: string, label: string, icon: React.ReactNode, on: boolean) => <li className="min-w-0 flex-1"><Link href={href} prefetch={href === '/app' ? false : undefined} aria-current={on ? 'page' : undefined} className={cn(barItem, on && 'font-bold text-accent-text [&_svg]:bg-accent-soft')}>{icon}<span className="max-w-full truncate">{label}</span></Link></li>
  return (
    <>
      <div className="dusk h-20 bg-night sm:hidden" />
      <nav aria-label={words.menu} className="dusk fixed inset-x-3 bottom-[max(env(safe-area-inset-bottom),0.625rem)] z-20 rounded-xl border border-line bg-surface shadow-lift sm:hidden">
        <ul className="flex px-1">
          {link('/', words.home, <House aria-hidden />, path === '/')}
          {property ? link('/plots', words.find, <Search aria-hidden />, path === '/plots') : link('/services', words.find, <Wrench aria-hidden />, path === '/services')}
          {property && city && cities.length > 1
            ? <li className="min-w-0 flex-1"><CityPicker current={city} cities={cities} bar /></li>
            : phone && <li className="min-w-0 flex-1"><a href={`tel:${phone}`} className={barItem}><Phone aria-hidden /><span className="max-w-full truncate">{words.call}</span></a></li>}
          {link('/app', words.login, <UserRound aria-hidden />, false)}
          <li className="min-w-0 flex-1"><NavSheet links={links} bar out={out} /></li>
        </ul>
      </nav>
    </>
  )
}
