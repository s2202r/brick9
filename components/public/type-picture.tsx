import { Hologram } from '@/components/art/hologram'
import type { PropertyType } from '@/lib/domain/types'
import { cn } from '@/lib/utils'

/** Beside a form: the kind of property picked in it. It is decoration, the field itself says the same. */
export const TypePicture = ({ type, className }: { type: string; className?: string }) => (
  <div className={cn('stage relative', className)}><Hologram key={type} type={type as PropertyType} code={type} className="grow-in absolute inset-0 size-full bg-none! lg:sticky lg:top-28 lg:h-full lg:max-h-[34rem]" /></div>
)
