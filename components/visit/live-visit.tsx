'use client'
import { LocateFixed, MapPinOff } from 'lucide-react'
import { useEffect, useState, useTransition } from 'react'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { Button } from '@/components/ui/button'
import { Sheet } from '@/components/ui/sheet'
import { useT } from '@/lib/i18n/client'
import { checkIn, savePoint, startVisit } from '@/lib/server/visits'
import { cn } from '@/lib/utils'

export const readPlace = () => new Promise<GeolocationPosition>((ok, no) => navigator.geolocation.getCurrentPosition(ok, no, { enableHighAccuracy: true, timeout: 25_000, maximumAge: 10_000 }))

/** Explains the location before the browser asks for it. A video visit starts at once, with no location. */
export function StartVisit({ visit, video }: { visit: string; video: boolean }) {
  const t = useT()
  const form = (
    <ActionForm action={startVisit}>
      <input type="hidden" name="visit" value={visit} />
      <SubmitButton block size="lg">{t(video ? 'visits.start' : 'visits.agreeStart')}</SubmitButton>
    </ActionForm>
  )
  if (video) return form
  return (
    <Sheet title={t('visits.locationTitle')} trigger={<Button block size="lg">{t('visits.start')}</Button>}>
      <ul className="mb-5 space-y-3">
        {(['visits.location1', 'visits.location2', 'visits.location3', 'visits.location4'] as const).map((k) => (
          <li key={k} className="flex gap-3"><span aria-hidden className="mt-2.5 size-2 shrink-0 bg-accent" />{t(k)}</li>
        ))}
      </ul>
      {form}
    </Sheet>
  )
}

/** Shown only while the visit runs. Leaving the page, or ending the visit, stops it. */
export function LiveLocation({ visit }: { visit: string }) {
  const t = useT()
  const [on, setOn] = useState(true)
  useEffect(() => {
    if (!('geolocation' in navigator)) return
    let last = 0
    const id = navigator.geolocation.watchPosition(
      ({ coords }) => {
        setOn(true)
        if (Date.now() - last < 30_000) return
        last = Date.now()
        // A missed point is not worth interrupting the agent for.
        savePoint({ visit, lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy }).catch(() => {})
      },
      () => setOn(false),
      { enableHighAccuracy: true, maximumAge: 15_000 },
    )
    return () => navigator.geolocation.clearWatch(id)
  }, [visit])
  return (
    <p role="status" className={cn('flex items-center gap-3 rounded-md px-4 py-3 font-medium', on ? 'bg-accent-soft text-accent-text' : 'bg-warning-soft text-warning')}>
      {on ? <LocateFixed className="size-5 shrink-0" /> : <MapPinOff className="size-5 shrink-0" />}{t(on ? 'visits.live' : 'visits.liveOff')}
    </p>
  )
}

export function CheckInButton({ visit, plot, code }: { visit: string; plot: string; code: string }) {
  const t = useT()
  const [pending, start] = useTransition()
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null)
  const go = () => start(async () => {
    setResult(null)
    try {
      const { coords } = await readPlace()
      setResult(await checkIn({ visit, plot, lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy }))
    } catch (error) {
      const denied = typeof GeolocationPositionError !== 'undefined' && error instanceof GeolocationPositionError
      setResult({ ok: false, message: t(denied ? (error.code === 1 ? 'gps.denied' : 'gps.unavailable') : 'error.unexpected') })
    }
  })
  return (
    <div>
      <Button block aria-disabled={pending} aria-label={`${t('visits.checkIn')}: ${code}`} onClick={() => !pending && go()}><LocateFixed className={pending ? 'animate-pulse' : ''} />{t(pending ? 'visits.checking' : 'visits.checkIn')}</Button>
      <p role={result && !result.ok ? 'alert' : 'status'} className={cn('font-medium', result && 'mt-2', result?.ok ? 'text-success' : 'text-danger')}>{result?.message}</p>
    </div>
  )
}
