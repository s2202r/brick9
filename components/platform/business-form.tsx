'use client'
import { useEffect, useState } from 'react'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { CheckField, Field } from '@/components/forms/field'
import { KindChoice, TradeChoice } from '@/components/forms/trade-choice'
import { BUSINESS_KINDS, type BusinessKind } from '@/lib/domain/trades'
import { slugFrom } from '@/lib/domain/slug'
import { COLOURS, readTry } from '@/lib/client/try-site'
import { useT } from '@/lib/i18n/client'
import { openBusiness } from '@/lib/server/signup'

export function BusinessForm({ trades, address, phone }: { trades: { id: string; label: string }[]; address: string; phone: string }) {
  const t = useT()
  const [name, setName] = useState('')
  const [slug, setSlug] = useState<string | null>(null)
  const [accent, setAccent] = useState<string>(COLOURS[0])
  const [kind, setKind] = useState<BusinessKind>('dealer')
  // The tab knows what was tried on the front page; the server does not.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { const tried = readTry(); if (tried) { setName(tried.name); setAccent(tried.accent); if (tried.kind) setKind(tried.kind) } }, [])
  const shown = slug ?? slugFrom(name)
  return (
    <ActionForm action={openBusiness} className="space-y-6">
      <KindChoice label={t('signup.kind')} name="kind" value={kind} onChange={setKind} options={BUSINESS_KINDS.map((k) => ({ value: k, label: t(`signup.kind.${k}`), help: t(`signup.kindHelp.${k}`) }))} />
      {kind === 'service' && <TradeChoice label={t('signup.trades')} hint={t('signup.tradesHelp')} trades={trades} />}
      <Field label={t('signup.business')} name="name" required maxLength={80} autoComplete="organization" value={name} onChange={(e) => setName(e.target.value)} hint={t('signup.businessHelp')} />
      <Field label={t('signup.address')} name="slug" required minLength={3} maxLength={42} pattern="[a-z0-9]([a-z0-9\-]*[a-z0-9])" autoCapitalize="none" autoComplete="off" spellCheck={false} value={shown} onChange={(e) => setSlug(e.target.value.toLowerCase())}
        hint={<>{shown && <><b className="font-semibold break-all text-ink">{address.replace('*', shown)}</b><br /></>}{t('signup.addressHelp')}</>} />
      <Field label={t('signup.person')} name="person" required maxLength={80} autoComplete="name" />
      <Field label={t('signup.phone')} name="phone" type="tel" inputMode="tel" autoComplete="tel" defaultValue={phone} hint={t('signup.phoneHelp')} />
      <fieldset>
        <legend className="mb-2 font-medium">{t('signup.colour')}</legend>
        <div className="flex flex-wrap gap-3">
          {COLOURS.map((c, i) => (
            <label key={c} className="grid size-14 cursor-pointer place-items-center rounded-md border-2 border-line bg-surface has-checked:border-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2">
              <input type="radio" name="accent" value={c} checked={c === accent} onChange={() => setAccent(c)} aria-label={t('signup.colourN', { n: i + 1 })} className="sr-only" /><span className="size-10 rounded-sm" style={{ background: c }} />
            </label>
          ))}
        </div>
        <p className="mt-2 text-ink-soft">{t('signup.colourHelp')}</p>
      </fieldset>
      <CheckField name="terms" required label={t('signup.accept')} />
      <SubmitButton block size="lg">{t('signup.open')}</SubmitButton>
    </ActionForm>
  )
}
