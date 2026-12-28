import type { ReactNode } from 'react'
import { Air } from '@/components/art/scene'
import { Skyline } from '@/components/art/skyline'
import { TitleModel } from '@/components/public/nav-tiles'
import { Town } from '@/components/art/town'
import type { CityItem } from '@/components/art/city'
import { cn } from '@/lib/utils'

type Props = { title: string; text?: string; /** Where this page lies, above its name. */ before?: ReactNode; /** The top of a list of properties: the same town in 3D, with what is on the list lit in it. */ town?: { items: CityItem[]; label: string; pause: string; play: string }; children?: ReactNode }

/** The top of every page but the first: its name, one line, and the town behind them. */
export const PageHead = ({ title, text, before, town, children }: Props) => (
  <Air part="head" className={cn('sky under-head relative isolate overflow-hidden text-on-night', !town && 'skyline-veil')}>
    <Skyline name={title} className="absolute inset-x-0 bottom-0 -z-20 h-full w-full" />
    {town && <><Town backed items={town.items} words={town} className="absolute inset-0" /><div aria-hidden className="sky-veil pointer-events-none absolute inset-0" /><div data-town-gap aria-hidden className="pointer-events-none absolute inset-0" /></>}
    {!town && <TitleModel className="right-[max(1rem,calc((100vw-80rem)/2))] -bottom-4 h-[19rem] w-auto" />}
    <div className={cn('rise mx-auto flex max-w-7xl flex-col px-4 py-8 lg:px-8 lg:py-14', town ? 'pointer-events-none relative z-10 min-h-72 lg:min-h-[25rem] lg:justify-center [&_a]:pointer-events-auto' : 'min-h-44 justify-center lg:min-h-72')}>
      {before}
      <h1 className="max-w-[18ch] text-[1.875rem] leading-[1.04] font-extrabold lg:text-6xl">{title}</h1>
      {text && <p className="mt-3 max-w-[46ch] text-lg leading-snug text-on-night-soft lg:text-xl">{text}</p>}
      {children}
    </div>
  </Air>
)
