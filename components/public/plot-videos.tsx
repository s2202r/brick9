'use client'
import { ExternalLink, Play } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Sheet } from '@/components/ui/sheet'
import { videoPage, videoPlayer, type Video } from '@/lib/domain/video'
import { useT } from '@/lib/i18n/client'
import { cn } from '@/lib/utils'

/** Nothing is loaded from YouTube or Instagram until the visitor presses play. */
export function PlotVideos({ videos, poster }: { videos: Video[]; poster: string | null }) {
  const t = useT()
  return (
    <ul className="mt-3 flex snap-x gap-3 overflow-x-auto pb-1">
      {videos.map((v, i) => {
        const name = t(`plot.video.${v.kind}`)
        const wide = v.kind === 'youtube'
        return (
          <li key={v.code} className="shrink-0 snap-start">
            <Sheet title={name} trigger={(
              <button type="button" aria-label={t('plot.playVideo', { n: i + 1, name })} className={cn('relative block h-64 overflow-hidden rounded-lg bg-accent text-left text-[#fff] transition-transform active:scale-[0.98]', wide ? 'w-[min(80vw,28rem)]' : 'w-36')}>
                {poster && <img src={poster} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />}
                <span aria-hidden className="absolute inset-0 bg-linear-to-t from-[#000]/85 via-[#000]/25 to-[#000]/20" />
                <span aria-hidden className="absolute top-1/2 left-1/2 grid size-16 -translate-1/2 place-items-center rounded-full bg-[#fff] text-[#111] shadow-lift"><Play className="ml-1 size-7 fill-current" /></span>
                <span className="absolute inset-x-3 bottom-3 leading-snug font-semibold">{name}</span>
              </button>
            )}>
              <iframe src={videoPlayer(v)} title={name} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin"
                className={cn('mx-auto block w-full rounded-lg bg-sunken', wide ? 'aspect-video' : v.kind === 'short' ? 'aspect-[9/16] max-h-[65dvh] max-w-[36.5dvh]' : 'h-[65dvh] max-w-[25rem]')} />
              <Button asChild variant="secondary" block className="my-4"><a href={videoPage(v)} target="_blank" rel="noopener noreferrer"><ExternalLink />{t(v.kind === 'reel' ? 'plot.openInstagram' : 'plot.openYoutube')}</a></Button>
            </Sheet>
          </li>
        )
      })}
    </ul>
  )
}
