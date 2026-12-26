'use client'
import { useRouter } from 'next/navigation'
import { useCallback, useRef, useState } from 'react'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { CheckField, Field } from '@/components/forms/field'
import { saveTray } from '@/components/public/tray'
import { goodProof } from '@/lib/domain/proof'
import type { Slot } from '@/lib/domain/slots'
import { showDate } from '@/lib/domain/time'
import { showTime } from '@/lib/domain/visits'
import { useT } from '@/lib/i18n/client'
import { bookVisit } from '@/lib/server/booking-actions'
import { cn } from '@/lib/utils'
import { keepVisit } from './my-visit-link'
import { SlotPicker } from './slot-picker'

async function solve(ticket: string): Promise<string> {
  const text = new TextEncoder()
  for (let n = 0; n < 1e7; n++) {
    if (goodProof(new Uint8Array(await crypto.subtle.digest('SHA-256', text.encode(`${ticket}.${n}`))))) return String(n)
  }
  return ''
}

type Props = { plots: string[]; slots: Slot[]; lines: string[]; seal: string; consent: string; tenant: string; ticket: string; state: string | null; ruleNotes: { ifUnknown: React.ReactNode; ifInside: React.ReactNode } }

export function BookForm({ plots, slots, lines, seal, consent, tenant, ticket, state, ruleNotes }: Props) {
  const t = useT()
  const router = useRouter()
  const [slot, setSlot] = useState<Slot | null>(null)
  const [lives, setLives] = useState('')
  const proof = useRef<Promise<string> | null>(null)
  const start = () => { proof.current ??= solve(ticket) }
  const send = useCallback(async (...[before, form]: Parameters<typeof bookVisit>) => {
    form.set('proof', (await (proof.current ??= solve(ticket))) ?? '')
    return bookVisit(before, form)
  }, [ticket])
  const booked = useCallback((s: { data?: unknown }) => {
    const { token, date } = s.data as { token: string; date: string }
    saveTray([])
    keepVisit({ token, date })
    router.push(`/my-visit/${token}`)
  }, [router])
  const radio = 'press flex min-h-12 cursor-pointer items-center justify-center rounded-md border-2 border-line bg-surface px-3 text-center font-semibold has-checked:border-accent has-checked:bg-accent-soft has-checked:text-accent-text has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent-text'

  return (
    <div onFocus={start}>
      <ActionForm action={send} onDone={booked} className="space-y-7">
        {plots.map((id) => <input key={id} type="hidden" name="plots" value={id} />)}
        <input type="hidden" name="seal" value={seal} /><input type="hidden" name="ticket" value={ticket} /><input type="hidden" name="lang" value={t.lang} />
        {/* People never see this. Scripts that fill every field give themselves away. */}
        <div aria-hidden className="absolute -left-[999rem] size-px overflow-hidden"><label>Website<input type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" /></label></div>

        <section aria-labelledby="when" className="space-y-5"><h2 id="when" className="text-2xl font-bold">{t('book.when')}</h2><SlotPicker slots={slots} onPick={setSlot} /></section>
        <fieldset>
          <legend className="mb-2 font-medium">{t('book.how')}</legend>
          <div className="grid grid-cols-2 gap-2">{(['on_site', 'video'] as const).map((m, i) => <label key={m} className={radio}><input type="radio" name="mode" value={m} defaultChecked={i === 0} className="sr-only" />{t(`book.${m}`)}</label>)}</div>
        </fieldset>

        <section aria-labelledby="who" className="space-y-4">
          <h2 id="who" className="text-2xl font-bold">{t('book.who')}</h2>
          <Field label={t('book.name')} name="name" required minLength={2} maxLength={80} autoComplete="name" />
          <Field label={t('book.phone')} name="phone" type="tel" inputMode="tel" required autoComplete="tel" hint={t('book.phoneHelp')} />
          {state && (
            <fieldset>
              <legend className="mb-2 font-medium">{t('book.live', { state })}</legend>
              <div className="grid grid-cols-2 gap-2">{(['yes', 'no'] as const).map((a) => <label key={a} className={radio}><input type="radio" name="lives" value={a} onChange={() => setLives(a)} className="sr-only" />{t(`book.${a}`)}</label>)}</div>
            </fieldset>
          )}
          <div aria-live="polite">{lives === 'yes' ? ruleNotes.ifInside : ruleNotes.ifUnknown}</div>
        </section>

        <section aria-labelledby="agree" className="card space-y-2 p-5">
          <h2 id="agree" className="text-2xl font-bold">{t('book.check')}</h2>
          <p className={cn('tnum font-semibold', !slot && 'text-ink-soft')}>{slot ? t('book.line', { date: showDate(slot.date, t.lang), from: showTime(slot.from), to: showTime(slot.to), tenant }) : t('book.pickTime')}</p>
          {lines.map((line) => <p key={line} className="tnum">{line}</p>)}
          <CheckField name="agree" required className="items-start pt-2" label={<>{t('book.agree')} {consent}</>} />
        </section>
        <SubmitButton block size="lg">{t('book.confirm')}</SubmitButton>
      </ActionForm>
      <p className="mt-3 text-base text-ink-soft">{t('book.free')}</p>
    </div>
  )
}
