'use client'
import { Camera, LocateFixed } from 'lucide-react'
import { useId, useRef, useState, useTransition } from 'react'
import { smaller } from '@/components/forms/file-field'
import { Button } from '@/components/ui/button'
import { readPlace } from '@/components/visit/live-visit'
import type { Spot } from '@/lib/domain/care'
import { isNetworkError } from '@/lib/domain/offline'
import { useT } from '@/lib/i18n/client'
import { addCarePhoto, arriveCareJob } from '@/lib/server/care'
import { cn } from '@/lib/utils'

/** The phone's place is read once, when this is pressed. */
export function ArriveButton({ job }: { job: string }) {
  const t = useT()
  const [pending, start] = useTransition()
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null)
  const go = () => start(async () => {
    setResult(null)
    try {
      const { coords } = await readPlace()
      setResult(await arriveCareJob({ job, lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy }))
    } catch (error) {
      const place = typeof GeolocationPositionError !== 'undefined' && error instanceof GeolocationPositionError
      setResult({ ok: false, message: t(place ? (error.code === 1 ? 'gps.denied' : 'gps.unavailable') : isNetworkError(error) ? 'offline.notSaved' : 'error.unexpected') })
    }
  })
  return (
    <div>
      <Button block size="lg" aria-disabled={pending} onClick={() => !pending && go()}><LocateFixed className={pending ? 'animate-pulse' : ''} />{t(pending ? 'care.looking' : 'care.arrive')}</Button>
      <p role={result && !result.ok ? 'alert' : 'status'} className={cn('font-medium', result && 'mt-2', result?.ok ? 'text-success' : 'text-danger')}>{result?.message}</p>
    </div>
  )
}

/** One place on the land: a tap opens the camera, and the picture goes up at once. */
export function TakePhoto({ job, property, spot, label }: { job: string; property: string; spot: Spot; label: string }) {
  const t = useT()
  const id = useId()
  const field = useRef<HTMLInputElement>(null)
  const [pending, start] = useTransition()
  const [bad, setBad] = useState('')
  const send = () => start(async () => {
    const file = field.current?.files?.[0]
    if (!file) return
    setBad('')
    const form = new FormData()
    form.set('job', job); form.set('property', property); form.set('spot', spot); form.set('file', await smaller(file))
    try {
      const r = await addCarePhoto(null, form)
      if (!r?.ok) setBad(r?.message ?? t('error.unexpected'))
    } catch (error) {
      setBad(t(isNetworkError(error) ? 'offline.notSaved' : 'error.unexpected'))
    }
    if (field.current) field.current.value = ''
  })
  return (
    <div>
      <label htmlFor={id} className={cn('flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-line-strong px-3 text-center leading-tight font-semibold has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent', pending && 'pointer-events-none opacity-60')}>
        <Camera className={cn('size-5 shrink-0', pending && 'animate-pulse')} aria-hidden />{pending ? t('care.sending') : t('care.takePhoto')}<span className="sr-only">: {label}</span>
        <input id={id} ref={field} type="file" accept="image/*" capture="environment" className="sr-only" onChange={send} />
      </label>
      <p role={bad ? 'alert' : 'status'} className="font-medium text-danger">{bad}</p>
    </div>
  )
}
