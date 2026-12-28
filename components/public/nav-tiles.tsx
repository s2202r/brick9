'use client'
import { Calculator, ChevronRight, Phone, Ruler, UserRound, type LucideIcon } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Model, type ModelName } from '@/components/art/model'
import { cn } from '@/lib/utils'
import type { NavLink } from './nav-sheet'

/** The picture that stands for a page, in the menu and beside its title. */
const PICTURE: Record<string, ModelName> = {
  '/plots': 'villa', '/plots?type=projects': 'project', '/services': 'room', '/works': 'build-3', '/post-property': 'plot-square', '/post-requirement': 'house', '/property-care': 'farmhouse', '/about': 'office', '/careers': 'office', '/testimonials': 'apartment',
  '/area-converter': 'plot-wide', '/emi-calculator': 'house', '/contact': 'shop', '/dealers': 'project', '/professionals': 'room', '/pricing': 'shop', '/#business': 'office',
  '/app/leads': 'shop', '/app/plots': 'project', '/app/visits': 'plot-square', '/app/deals': 'villa', '/app/commission': 'apartment', '/app/reports': 'office', '/app/care': 'farmhouse', '/app/services': 'room', '/app/quotes': 'build-2', '/app/enquiries': 'house', '/app/reviews': 'villa', '/app/team': 'office', '/app/agents': 'office',
  '/app/settings': 'shop', '/app/export': 'warehouse', '/app/notifications': 'apartment', '/admin': 'project',
}
const pictureFor = (path: string) => { for (let p = path; p.length > 1; p = p.slice(0, Math.max(0, p.lastIndexOf('/')))) if (PICTURE[p]) return PICTURE[p]; return null }

/** The model beside a page's title, where there is room for it. */
export function TitleModel({ className }: { className?: string }) {
  const name = pictureFor(usePathname())
  return name && <Model name={name} className={cn('float pointer-events-none absolute -z-[5] max-lg:hidden print:hidden', className)} />
}

const ICON: Record<string, LucideIcon> = { '/area-converter': Ruler, '/emi-calculator': Calculator, '/contact': Phone }
/** Every page behind the menu: the main ones with their picture, the small ones as rows. */
export function NavTiles({ links, onGo, wide }: { links: NavLink[]; onGo: () => void; wide?: boolean }) {
  const path = usePathname()
  const small = (l: NavLink) => l.href in ICON || !PICTURE[l.href] || l.href.startsWith('/app')
  const [big, rows] = [links.filter((l) => !small(l)), links.filter(small)]
  return (
    <>
      <ul className={cn('grid gap-3', wide ? 'grid-cols-[repeat(auto-fit,minmax(11.5rem,1fr))]' : 'grid-cols-2')}>
        {big.map((l) => (
          <li key={l.href} className={wide ? undefined : 'first:nth-last-[odd]:col-span-2'}><Link href={l.href} prefetch={false} onClick={onGo} aria-current={path === l.href ? 'page' : undefined} className="lift press group flex h-full flex-col overflow-hidden rounded-lg border border-line bg-surface shadow-soft aria-[current]:border-accent">
            <span className="stage relative block h-24 overflow-hidden lg:h-28"><Model name={PICTURE[l.href]!} className="zoom absolute inset-0 size-full p-1" /></span>
            <span className="flex min-h-12 flex-1 items-center px-3 py-2 leading-tight font-semibold">{l.label}</span>
          </Link></li>
        ))}
      </ul>
      {rows.length > 0 && <ul className={cn('mt-3', wide ? 'flex flex-wrap gap-2' : 'panel')}>{rows.map((l) => { const Icon = ICON[l.href] ?? UserRound; return (
        <li key={l.href}><Link href={l.href} prefetch={false} onClick={onGo} className={cn('press flex items-center gap-3 font-semibold', wide ? 'min-h-11 rounded-full bg-sunken px-4' : 'min-h-14 text-lg')}><Icon className="size-5 shrink-0 text-accent-text" aria-hidden />{l.label}{!wide && <ChevronRight className="ml-auto text-ink-soft" aria-hidden />}</Link></li>) })}</ul>}
    </>
  )
}
