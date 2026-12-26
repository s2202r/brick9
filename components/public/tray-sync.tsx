'use client'
import { X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { useT } from '@/lib/i18n/client'
import { saveTray, type TrayPlot } from './tray'

/** Drops plots that were sold or taken down since they were chosen. */
export function TraySync({ plots }: { plots: TrayPlot[] }) {
  const key = JSON.stringify(plots)
  useEffect(() => { saveTray(JSON.parse(key) as TrayPlot[]) }, [key])
  return null
}

export function RemoveFromVisit({ plot, rest }: { plot: string; rest: string[] }) {
  const t = useT()
  const router = useRouter()
  return (
    <button type="button" aria-label={`${t('plot.remove')}: ${plot.toUpperCase()}`} onClick={() => router.replace(`/book?plots=${rest.join(',')}`, { scroll: false })} className="grid size-11 shrink-0 place-items-center rounded-full bg-sunken"><X className="size-5" /></button>
  )
}
