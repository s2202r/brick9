import type { ReactNode } from 'react'
import { Skyline } from '@/components/art/skyline'

/** The top of every page but the first: its name, one line, and the town behind them. */
export const PageHead = ({ title, text, before, children }: { title: string; text?: string; /** Where this page lies, above its name. */ before?: ReactNode; children?: ReactNode }) => (
  <section className="sky skyline-veil relative isolate overflow-hidden text-on-night">
    <Skyline name={title} className="absolute inset-x-0 bottom-0 -z-20 h-full w-full" />
    <div className="rise mx-auto flex min-h-44 max-w-7xl flex-col justify-center px-4 py-8 lg:min-h-72 lg:px-8 lg:py-14">
      {before}
      <h1 className="max-w-[18ch] text-[1.875rem] leading-[1.04] font-extrabold lg:text-6xl">{title}</h1>
      {text && <p className="mt-3 max-w-[46ch] text-lg leading-snug text-on-night-soft lg:text-xl">{text}</p>}
      {children}
    </div>
  </section>
)
