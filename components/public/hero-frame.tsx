import type { ReactNode } from 'react'
import { HeroModel, type HeroProps } from '@/components/art/hero-model'
import { cn } from '@/lib/utils'
import { HeroSlider } from './hero-slider'

type Props = { count: number; version: number; title: string; text: string; model: HeroProps; children: ReactNode }

/** The words beside the broker's 3D picture. Uploaded photos take the whole width instead, and the picture follows below them. */
export function HeroFrame({ count, version, title, text, model: show, children }: Props) {
  const [photos, off] = [count > 0, show.kind === 'off']
  const words = (
    <div className={photos ? 'max-w-3xl' : 'relative z-10 max-lg:pointer-events-none'}>
      <h1 className={cn(off ? 'max-w-[18ch]' : 'max-w-[12ch]', 'text-[1.875rem] leading-[1.02] font-extrabold sm:text-6xl lg:text-[2.375rem] xl:text-[2.75rem]')}>{title}</h1>
      <p className="mt-5 max-w-[34ch] text-xl leading-snug text-on-night-soft lg:text-[1.125rem]">{text}</p>
    </div>
  )
  const model = !off && <HeroModel {...show} className={photos ? 'h-[24rem] pb-14 lg:h-[38rem] lg:pb-0 lg:pt-10' : 'h-[22rem] sm:h-[28rem] max-lg:mb-16 lg:absolute lg:inset-y-0 lg:right-0 lg:h-full lg:w-[56%]'} />
  return (
    <>
      <section className={cn('grid-field overflow-hidden bg-night text-on-night', photos && 'deep')}>
        {photos && <><HeroSlider count={count} version={version} /><div aria-hidden className="pointer-events-none absolute inset-0 bg-linear-to-b from-night/85 via-night/70 to-night lg:bg-linear-to-r lg:from-night/95 lg:via-night/65 lg:to-night/20" /></>}
        <div className={cn('relative mx-auto max-w-7xl px-4 pt-12 lg:flex lg:items-center lg:px-8 lg:pt-0 lg:pb-24', off && !photos ? 'pb-14 lg:min-h-[26rem]' : 'lg:min-h-[40rem]', photos && 'pointer-events-none min-h-[34rem] pb-36')}>{words}{!photos && model && <div className="-mx-4 lg:static lg:mx-0">{model}</div>}</div>
      </section>
      <div className="relative z-10 mx-auto mt-6 max-w-7xl px-3 lg:-mt-20 lg:px-8"><div className="card lit rounded-xl p-5 sm:p-7">{children}</div></div>
      {photos && model && <section className="grid-field mt-14 overflow-hidden bg-night text-on-night">{model}</section>}
    </>
  )
}
