import type { ReactNode } from 'react'
import { PlotOutline } from '@/components/plot/plot-outline'
import { t } from '@/lib/i18n'
import { cn } from '@/lib/utils'

export function EmptyState({ title, help, action }: { title: string; help?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-lg border border-dashed border-line-strong px-5 py-8">
      <PlotOutline className="size-16" />
      <div>
        <p className="text-xl leading-snug font-semibold">{title}</p>
        {help && <p className="mt-1 max-w-[52ch] text-ink-soft">{help}</p>}
      </div>
      {action}
    </div>
  )
}

export function PermissionDenied({ help }: { help?: string }) {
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
  return (
    <div role="status" aria-label={t('common.loading')} className="space-y-4 py-2">
      <Skeleton className="h-9 w-40" />
      <Skeleton className="h-40" />
      <Skeleton className="h-16" />
      <Skeleton className="h-16" />
    </div>
  )
}

export function PageTitle({ title, help, action }: { title: string; help?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-3xl leading-tight font-bold">{title}</h1>
        {help && <p className="mt-1 max-w-[60ch] text-ink-soft">{help}</p>}
      </div>
      {action}
    </div>
  )
}
