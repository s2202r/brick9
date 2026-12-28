import type { ReactNode } from 'react'
import { HeroModel, type HeroProps } from '@/components/art/hero-model'
import { Air } from '@/components/art/scene'
import { Skyline } from '@/components/art/skyline'
import { Town } from '@/components/art/town'
import { EMPTY_CITY } from '@/lib/domain/property'
import { cn } from '@/lib/utils'
import { HeroSlider } from './hero-slider'

type Props = { count: number; version: number; title: string; text: string; model: HeroProps & { pause: string; play: string }; children: ReactNode }

/**
 * The first screen: the picture fills all of it, the words stand above and the search below, so both are there without scrolling.
 * The picture is the dealer's choice: the 3D town, one listing, or nothing. Uploaded photos take its place, and it follows below them.
 */
export function HeroFrame({ count, version, title, text, model: show, children }: Props) {
  const [photos, off, one] = [count > 0, show.kind === 'off', show.kind === 'one' && show.items.length > 0]
  const town = !off && !one
  const named = show.kind === 'town' && show.items.length > 0
  const model = (className: string) => town
    ? <Town items={named ? show.items : EMPTY_CITY} words={named ? { label: show.label, pause: show.pause, play: show.play } : undefined} className={className} />
    : one && <HeroModel {...show} className={className} />
  return (
    <>
      <Air part="home" className={cn('sky under-head relative isolate flex flex-col overflow-hidden text-on-night', photos && 'deep', off && !photos ? 'lg:min-h-[30rem]' : 'min-h-[max(36rem,calc(100svh-6rem))] sm:min-h-[max(38rem,calc(100svh-3rem))] lg:min-h-[clamp(41rem,calc(100svh-2.25rem),67rem)]')}>
        {photos && <><HeroSlider count={count} version={version} /><div aria-hidden className="pointer-events-none absolute inset-0 bg-linear-to-b from-night/85 via-night/30 to-night/80 lg:bg-linear-to-r lg:from-night/85 lg:via-night/35 lg:to-transparent" /></>}
        {!photos && town && <><Skyline name={title} part="home" className="town-wait absolute inset-x-0 bottom-0 h-80 w-full overflow-visible lg:h-[26rem]" />{model('absolute inset-0')}</>}
        {!photos && one && model('absolute inset-x-0 top-52 bottom-60 lg:inset-y-0 lg:right-0 lg:left-auto lg:w-[56%]')}
        {!photos && <div aria-hidden className="sky-veil pointer-events-none absolute inset-0" />}
        <div className="pointer-events-none relative z-10 mx-auto w-full max-w-7xl px-4 pt-7 sm:pt-12 lg:px-8 lg:pt-20">
          <div data-town-avoid className="rise max-w-[34rem]">
            <h1 className={cn(off ? 'max-w-[18ch]' : 'max-w-[15ch]', 'pr-10 sm:pr-0 text-[1.875rem] leading-[1.04] font-extrabold sm:text-6xl lg:text-[2.375rem] xl:text-[2.75rem]')}>{title}</h1>
            <p className="mt-3 max-w-[36ch] text-lg leading-snug text-on-night-soft lg:mt-5 lg:text-[1.125rem]">{text}</p>
          </div>
        </div>
        <div data-town-gap className={cn('pointer-events-none flex-1', off && !photos ? 'min-h-10' : 'min-h-[11rem]')} />
        <div className="relative z-10 mx-auto w-full max-w-7xl px-3 pb-3 lg:px-8 lg:pb-8"><div data-town-avoid className="card lit rounded-xl p-4 text-ink sm:p-6">{children}</div></div>
      </Air>
      {!off && show.hint && !photos && <p className="px-4 pt-3 text-center text-base text-ink-soft">{show.hint}</p>}
      {photos && !off && <Air part="home" className="sky relative isolate mt-14 h-[26rem] overflow-hidden text-on-night lg:h-[38rem]">{model('absolute inset-0')}</Air>}
    </>
  )
}
