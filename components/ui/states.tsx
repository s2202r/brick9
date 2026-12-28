'use client'
import type { ReactNode } from 'react'
import { Air } from '@/components/art/scene'
import { Skyline } from '@/components/art/skyline'
import { Hologram } from '@/components/art/hologram'
import { TitleModel } from '@/components/public/nav-tiles'
import { useT } from '@/lib/i18n/client'
import { cn } from '@/lib/utils'

const SHOWN = ['plot', 'villa', 'apartment', 'shop', 'project', 'farmhouse'] as const

export function EmptyState({ title, help, action }: { title: string; help?: string; action?: ReactNode }) {
  return (
    <div className="card grid overflow-hidden rounded-xl text-ink sm:grid-cols-[1.1fr_1fr]">
      <div className="relative h-44 sm:order-2 sm:h-full sm:min-h-56"><Hologram type={SHOWN[[...title].reduce((n, c) => n + c.charCodeAt(0), 0) % SHOWN.length]!} code={title} className="absolute inset-0 size-full" /></div>
      <div className="flex flex-col items-start justify-center gap-4 p-5 lg:p-8">
        <div>
          <p className="wide text-2xl leading-snug font-bold">{title}</p>
          {help && <p className="mt-1.5 max-w-[52ch] text-ink-soft">{help}</p>}
        </div>
        {action}
      </div>
    </div>
  )
}

export function PermissionDenied({ help }: { help?: string }) {
  const t = useT()
  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <h1 className="text-2xl font-bold">{t('denied.title')}</h1>
      <p className="mt-2 text-ink-soft">{help ?? t('denied.help')}</p>
    </div>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-md bg-sunken', className)} />
}

export function PageSkeleton() {
  const t = useT()
  return (
    <div role="status" aria-label={t('common.loading')} className="space-y-4 py-2">
      <Skeleton className="h-9 w-40" />
      <Skeleton className="h-40" />
      <Skeleton className="h-16" />
      <Skeleton className="h-16" />
    </div>
  )
}

/** The top of every screen of the team and of the platform's admin. */
export function PageTitle({ title, help, action, wide }: { title: string; help?: ReactNode; action?: ReactNode; wide?: boolean }) {
  return (
    <Air part="head" as="div" className={cn('sky skyline-veil relative isolate mb-6 flex min-h-28 flex-wrap items-center justify-between gap-3 overflow-hidden rounded-xl border border-line p-4 shadow-soft sm:p-5 lg:mb-8 lg:min-h-40 lg:p-8', wide && 'wide-page')}>
      <Skyline name={title} className="absolute inset-x-0 bottom-0 -z-20 h-full w-full print:hidden" />
      <TitleModel className={cn('-bottom-3 h-44 w-auto', action ? 'right-64 max-xl:hidden' : 'right-6')} />
      <div className="min-w-0">
        <h1 className="text-[1.625rem] leading-[1.1] font-extrabold lg:text-[2rem]">{title}</h1>
        {help && <p className="mt-1 max-w-[60ch] text-ink-soft">{help}</p>}
      </div>
      {action}
    </Air>
  )
}
