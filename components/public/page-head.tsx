import type { ReactNode } from 'react'
import { Hologram } from '@/components/art/hologram'
import type { PropertyType } from '@/lib/domain/types'

/** The top of a menu page: its name, one line, and a drawn property beside them. */
export const PageHead = ({ title, text, art, children }: { title: string; text?: string; art: PropertyType; children?: ReactNode }) => (
  <section className="relative isolate overflow-hidden border-b border-line bg-night text-on-night">
    <Hologram type={art} code={title} className="absolute inset-y-0 -right-[38%] -z-10 h-full w-full opacity-60 mask-l-from-25% mask-l-to-75% lg:right-0 lg:w-1/2 lg:opacity-100 lg:mask-l-to-100% lg:mask-l-from-60%" />
    <div className="mx-auto max-w-7xl px-4 py-12 lg:px-8 lg:py-20">
      <h1 className="max-w-[16ch] text-[1.875rem] leading-[1.04] font-extrabold lg:text-6xl">{title}</h1>
      {text && <p className="mt-4 max-w-[42ch] text-xl leading-snug text-on-night-soft">{text}</p>}
      {children}
    </div>
  </section>
)
