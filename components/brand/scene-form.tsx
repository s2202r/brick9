'use client'
import { CloudFog, CloudRain, CloudSun, Snowflake, Sun, ThermometerSun } from 'lucide-react'
import { useState } from 'react'
import { Air } from '@/components/art/scene'
import { Skyline } from '@/components/art/skyline'
import { Town } from '@/components/art/town'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { CheckField } from '@/components/forms/field'
import { EMPTY_CITY } from '@/lib/domain/property'
import { LANDS, WEATHERS, type Place, type SceneChoice } from '@/lib/domain/scene'
import { useT } from '@/lib/i18n/client'
import type { ActionState } from '@/lib/server/result'
import { cn } from '@/lib/utils'

const ICONS = { clear: CloudSun, hot: ThermometerSun, dry: Sun, rain: CloudRain, mist: CloudFog, snow: Snowflake } as const
const choice = 'press relative cursor-pointer overflow-hidden rounded-md border-2 has-focus-visible:outline-2 has-focus-visible:outline-offset-2'

function Pick({ part, place, set }: { part: 'home' | 'head'; place: Place; set: (p: Place) => void }) {
  const t = useT()
  return (
    <div className="space-y-5">
      <fieldset>
        <legend className="mb-2 font-medium">{t('scene.land')}</legend>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {LANDS.map((land) => (
            <label key={land} className={cn(choice, 'bg-surface', place.land === land ? 'border-accent-text' : 'border-line')}>
              <input type="radio" name={`${part}-land`} value={land} checked={place.land === land} onChange={() => set({ ...place, land })} className="sr-only" />
              <Air as="div" part={part} place={{ land, weather: place.weather }} className="sky h-20 overflow-hidden"><Skyline name="x" place={{ land, weather: place.weather }} className="size-full" /></Air>
              <span className={cn('block px-3 py-2.5 leading-tight font-semibold', place.land === land && 'bg-accent-soft')}>{t(`scene.${land}`)}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-2 font-medium">{t('scene.weather')}</legend>
        <div className="flex flex-wrap gap-2.5">
          {WEATHERS.map((weather) => {
            const Icon = ICONS[weather]
            return (
              <label key={weather} className={cn(choice, 'flex min-h-11 items-center gap-2 px-3.5 py-2 font-semibold', place.weather === weather ? 'border-accent-text bg-accent-soft' : 'border-line-strong bg-surface')}>
                <input type="radio" name={`${part}-weather`} value={weather} checked={place.weather === weather} onChange={() => set({ ...place, weather })} className="sr-only" /><Icon className="size-5 text-accent-text" aria-hidden />{t(`scene.${weather}`)}
              </label>
            )
          })}
        </div>
      </fieldset>
    </div>
  )
}

const View = ({ part, place, className }: { part: 'home' | 'head'; place: Place; className: string }) => (
  <Air as="div" part={part} place={place} className={cn('sky relative isolate overflow-hidden rounded-lg', className)}>
    <Skyline name={part} place={place} className="absolute inset-0 -z-10 size-full" />
    <div aria-hidden inert><Town key={place.land + place.weather} backed items={EMPTY_CITY} className="absolute inset-0" /></div>
  </Air>
)

/** The land and the weather a website stands in, seen in 3D before it is saved. */
export function SceneForm({ scene, action }: { scene: SceneChoice; action: (state: ActionState, form: FormData) => Promise<ActionState> }) {
  const t = useT()
  const [home, setHome] = useState(scene.home)
  const [own, setOwn] = useState(scene.head !== null)
  const [head, setHead] = useState(scene.head ?? scene.home)
  return (
    <ActionForm action={action} className="card mt-8 space-y-5 p-5">
      <div><h2 className="text-xl font-bold">{t('scene.title')}</h2><p className="mt-1 text-ink-soft">{t('scene.help')}</p></div>
      <h3 className="text-lg font-bold">{t('scene.home')}</h3>
      <View part="home" place={home} className="h-72 sm:h-88" />
      <Pick part="home" place={home} set={setHome} />
      <CheckField name="own" checked={own} onChange={(e) => { setOwn(e.target.checked); if (e.target.checked && !own) setHead(home) }} label={t('scene.own')} />
      {own && <><h3 className="text-lg font-bold">{t('scene.head')}</h3><View part="head" place={head} className="h-52 sm:h-64" /><Pick part="head" place={head} set={setHead} /></>}
      <SubmitButton block size="lg">{t('scene.save')}</SubmitButton>
    </ActionForm>
  )
}
