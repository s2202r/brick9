import Link from 'next/link'
import { EMPTY_CITY } from '@/lib/domain/property'
import type { HeroModel as Kind } from '@/lib/domain/hero'
import { cn } from '@/lib/utils'
import { City, type CityItem } from './city'
import { Hologram } from './hologram'

export type HeroItem = CityItem & { title: string; code: string; frontM: number | null; depthM: number | null; sqm: number }
export type HeroProps = { kind: Kind; items: HeroItem[]; label: string; hint: string }

/** The 3D picture of a dealer's home page. Without a listing to show, both kinds become the plain town, which carries no names or prices. */
export function HeroModel({ kind, items, label, hint, className }: HeroProps & { className?: string }) {
  if (kind === 'off') return null
  const [one] = items
  if (!one || kind === 'plain') return <City items={EMPTY_CITY} className={className} />
  if (kind === 'town') return <City items={items} label={label} hint={hint} className={className} />
  const tag = <><b className="wide block text-2xl leading-tight">{one.title}</b><span className="block text-on-night-soft">{one.detail}</span></>
  const box = 'cut tnum block rounded-md border border-(--glow) bg-night px-5 py-3 text-on-night shadow-lift'
  return (
    <div className={cn('relative', className)}>
      <Hologram {...one} className="absolute inset-0 size-full -translate-y-[7%] mask-radial-from-55% mask-radial-to-85%" />
      <div className="absolute inset-x-4 bottom-5 flex justify-center lg:bottom-28">{one.href ? <Link href={one.href} className={cn(box, 'press hover:bg-accent hover:text-on-accent hover:[&_span]:text-on-accent')}>{tag}</Link> : <span className={box}>{tag}</span>}</div>
    </div>
  )
}
