import { Hologram } from '@/components/art/hologram'
import type { PublicPlot } from '@/lib/domain/search'
import { feet } from '@/lib/domain/search'
import { cn } from '@/lib/utils'

/** The photo if there is one. Else a lit model of its kind, and for land one in its real proportions. */
export function PropertyPicture({ plot: p, eager, sizes, className, origin = '' }: { plot: PublicPlot; /** Where the photos are, when it is another website than this one. */ origin?: string; eager?: boolean; sizes: string; className?: string }) {
  const fill = cn('absolute inset-0 size-full', className)
  if (p.photo) return <img src={`${origin}/media/${p.photo}/480`} srcSet={`${origin}/media/${p.photo}/480 480w, ${origin}/media/${p.photo}/960 960w`} sizes={sizes} alt="" loading={eager ? 'eager' : 'lazy'} className={cn(fill, 'object-cover')} />
  return <Hologram {...p} labels={p.frontM && p.depthM ? { front: `${feet(p.frontM)}′`, depth: `${feet(p.depthM)}′`, road: p.roadM && `${feet(p.roadM)}′` } : null} className={fill} />
}
