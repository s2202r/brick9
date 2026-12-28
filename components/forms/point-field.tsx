'use client'
import { LocateFixed } from 'lucide-react'
import { useState } from 'react'
import { Field } from '@/components/forms/field'
import { Button } from '@/components/ui/button'
import { useT } from '@/lib/i18n/client'

export function PointField({ value: initial, optional }: { value: string; optional?: boolean }) {
  const t = useT()
  const [value, setValue] = useState(initial)
  const [note, setNote] = useState('')
  const locate = () => {
    if (!('geolocation' in navigator)) return setNote(t('gps.unavailable'))
    setNote(t('gps.looking'))
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => { setValue(`${coords.latitude.toFixed(6)}, ${coords.longitude.toFixed(6)}`); setNote(t('gps.accuracy', { n: Math.round(coords.accuracy) })) },
      (error) => setNote(t(error.code === error.PERMISSION_DENIED ? 'gps.denied' : 'gps.unavailable')),
      { enableHighAccuracy: true, timeout: 20_000, maximumAge: 0 },
    )
  }
  return (
    <div className="space-y-3">
      <Button variant="secondary" block onClick={locate}><LocateFixed />{t('plots.standHere')}</Button>
      <p role="status" className="text-base text-ink-soft">{note}</p>
      <Field label={t('plots.point')} name="point" required={!optional} inputMode="text" placeholder="0.000000, 0.000000" hint={t('plots.pointHelp')} value={value} onChange={(e) => setValue(e.target.value)} />
    </div>
  )
}
