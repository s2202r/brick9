'use client'
import { useState } from 'react'
import { HeroModel, type HeroItem } from '@/components/art/hero-model'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { CheckField } from '@/components/forms/field'
import { HERO_MODELS, heroListings, MAX_HERO, type HeroModel as Kind } from '@/lib/domain/hero'
import { useT } from '@/lib/i18n/client'
import { saveHero } from '@/lib/server/site-settings'
import { cn } from '@/lib/utils'

type Props = { model: Kind; picked: string[]; listings: (HeroItem & { id: string })[]; photos: { on: boolean } | null }

/** The 3D picture on the home page, shown as it will look before it is saved. */
export function HeroForm({ model, picked, listings, photos }: Props) {
  const t = useT()
  const [kind, setKind] = useState(model)
  const [picks, setPicks] = useState(picked)
  const most = kind === 'one' ? 1 : MAX_HERO
  const pick = (id: string, on: boolean) => setPicks((now) => (!on ? now.filter((x) => x !== id) : most === 1 ? [id] : [...now, id]))
  const chosen = picks.slice(0, most)
  const shown = heroListings(kind, chosen, listings)
  return (
    <ActionForm action={saveHero} className="card mt-8 space-y-5 p-5">
      <div><h2 className="text-xl font-bold">{t('hero.title')}</h2><p className="mt-1 text-ink-soft">{t('hero.help')}</p></div>
      <div aria-hidden inert className="grid-field grid h-72 place-items-stretch overflow-hidden rounded-lg bg-night text-on-night sm:h-88">
        {kind === 'off' ? <p className="self-center text-center text-lg text-on-night-soft">{t('hero.off')}</p> : <HeroModel key={`${kind}${shown.map((x) => x.id).join()}`} kind={kind} items={shown} label="" hint="" className="h-full lg:[&_.city]:[--s:0.55]! lg:[&>.absolute]:bottom-4" />}
      </div>
      <fieldset>
        <legend className="sr-only">{t('hero.title')}</legend>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {HERO_MODELS.map((m) => (
            <label key={m} className={cn('press flex min-h-14 cursor-pointer items-center gap-3 rounded-md border px-4 py-3 leading-snug has-focus-visible:outline-2 has-focus-visible:outline-offset-2', kind === m ? 'border-accent-text bg-accent-soft' : 'border-line-strong')}>
              <input type="radio" name="model" value={m} checked={kind === m} onChange={() => setKind(m)} className="size-6 shrink-0 accent-accent" />
              <span><span className="block font-semibold">{t(`hero.${m}`)}</span><span className="block text-ink-soft">{t(`hero.${m}Help`)}</span></span>
            </label>
          ))}
        </div>
      </fieldset>
      {(kind === 'town' || kind === 'one') && listings.length > 0 && (
        <fieldset>
          <legend className="font-medium">{t('hero.pick')}</legend>
          <p className="text-base text-ink-soft">{t('hero.pickHelp', { n: most })}</p>
          <div className="mt-2 max-h-80 overflow-y-auto rounded-md border border-line px-4 py-1">
            {listings.map((p) => <CheckField key={p.id} name="plots" value={p.id} checked={chosen.includes(p.id)} disabled={most > 1 && chosen.length >= most && !chosen.includes(p.id)} onChange={(e) => pick(p.id, e.target.checked)} label={<span className="tnum">{p.title} <span className="font-normal text-ink-soft">· {p.detail}</span></span>} />)}
          </div>
        </fieldset>
      )}
      {photos && <CheckField name="photos" defaultChecked={photos.on} label={t('hero.photos')} />}
      <SubmitButton block size="lg">{t('hero.save')}</SubmitButton>
    </ActionForm>
  )
}
