'use client'
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useT } from '@/lib/i18n/client'

const EVERY_MS = 6000

/** Home page photos. They change by themselves until the visitor touches them, presses pause, or has asked their phone for less motion. */
export function HeroSlider({ count, version }: { count: number; version: number }) {
  const t = useT()
  const strip = useRef<HTMLUListElement>(null)
  const [at, setAt] = useState(0)
  const [playing, setPlaying] = useState(false)
  const go = (to: number) => {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const e = strip.current
    e?.scrollTo({ left: ((to + count) % count) * e.clientWidth, behavior: calm ? 'instant' : 'smooth' })
  }
  // Starting after the first paint keeps the server's page the same for everybody.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { if (count > 1 && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) setPlaying(true) }, [count])
  useEffect(() => {
    if (!playing) return
    const timer = setInterval(() => { if (!document.hidden) go(at + 1) }, EVERY_MS)
    return () => clearInterval(timer)
  })
  const button = 'grid size-11 place-items-center rounded-full'
  const press = (to: number) => () => { setPlaying(false); go(to) }
  return (
    <div role="group" aria-roledescription="carousel" aria-label={t('slider.label')} className="absolute inset-0">
      <ul ref={strip} tabIndex={0} aria-label={t('slider.label')} onKeyDown={(e) => { if (e.key.startsWith('Arrow')) setPlaying(false) }} onPointerDown={() => setPlaying(false)} onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        className="flex h-full snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {Array.from({ length: count }, (_, i) => {
          const src = (w: number) => `/media/hero-${i + 1}/${w}?v=${version}`
          return (
            <li key={i} className="w-full shrink-0 snap-center snap-always" aria-hidden={i !== at}>
              <img src={src(960)} srcSet={`${src(480)} 480w, ${src(960)} 960w, ${src(1600)} 1600w`} sizes="100vw" alt="" fetchPriority={i === 0 ? 'high' : undefined} loading={i === 0 ? 'eager' : 'lazy'} className="size-full object-cover" />
            </li>
          )
        })}
      </ul>
      {count > 1 && (
        <div className="absolute top-23 right-3 z-10 lg:top-26 flex items-center rounded-full bg-[#000]/60 text-[#fff] lg:right-8">
          <button type="button" className={button} aria-label={t('slider.back')} onClick={press(at - 1)}><ChevronLeft aria-hidden /></button>
          <span className="tnum min-w-9 text-center font-semibold"><span className="sr-only">{t('slider.at', { n: at + 1, total: count })}</span><span aria-hidden>{at + 1}/{count}</span></span>
          <button type="button" className={button} aria-label={t('slider.next')} onClick={press(at + 1)}><ChevronRight aria-hidden /></button>
          <button type="button" className={button} aria-label={t(playing ? 'slider.pause' : 'slider.play')} onClick={() => setPlaying(!playing)}>{playing ? <Pause className="size-5" aria-hidden /> : <Play className="size-5" aria-hidden />}</button>
        </div>
      )}
    </div>
  )
}
