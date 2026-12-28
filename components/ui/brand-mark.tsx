import { cn } from '@/lib/utils'

/** Logo, name and the line under them, as the owner chose. The name may stay away only when there is a logo; screen readers hear it then. */
export function BrandMark({ logo, name, tagline, showName, small }: { logo: string | null; name: string; tagline: string; showName: boolean; /** For the narrow rail of the team's app, where the line gets the whole width. */ small?: boolean }) {
  const named = showName || !logo
  const picture = logo && <img src={logo} alt={named ? '' : name} className={cn('w-auto shrink-0 object-contain object-left', !named ? 'max-w-44' : small ? 'max-w-20' : 'max-w-20 sm:max-w-32', !named && tagline ? 'h-8' : 'h-10')} />
  const line = tagline && <span className="mt-0.5 line-clamp-2 text-[0.8125rem] leading-tight font-medium tracking-normal text-ink-soft [font-stretch:100%] sm:text-sm">{tagline}</span>
  const title = <span className={cn('wide leading-tight font-extrabold wrap-anywhere', small ? 'line-clamp-2' : 'block sm:text-xl', name.length > 22 ? 'text-base' : 'text-lg')}>{name}</span>
  if (named && !small) return <span className="flex min-w-0 items-center gap-3">{picture}<span className="min-w-0">{title}{line}</span></span>
  return <span className="flex min-w-0 flex-col items-start">{named ? <span className="flex min-w-0 items-center gap-3">{picture}{title}</span> : picture}{line}</span>
}
