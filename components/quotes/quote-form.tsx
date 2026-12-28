'use client'
import { Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { Field, SelectField, TextField } from '@/components/forms/field'
import { Button } from '@/components/ui/button'
import { billRupees } from '@/lib/domain/credit-total'
import { MAX_QUOTE_LINES, MAX_QUOTE_STAGES, quoteTotal } from '@/lib/domain/quotes'
import { PRICE_UNITS, type PriceUnit } from '@/lib/domain/trades'
import { useT } from '@/lib/i18n/client'
import { saveQuote } from '@/lib/server/quotes'

type Line = { key: number; name: string; detail: string; per: PriceUnit; qty: string; rate: string }
type Stage = { key: number; name: string; percent: string }
export type QuoteStart = {
  quote?: string; replaces?: string; enquiry?: string; name: string; phone: string; title: string; place: string; terms: string; gst: string; valid: string
  lines: Omit<Line, 'key'>[]; stages: Omit<Stage, 'key'>[]
}
type Offer = { name: string; detail: string; per: PriceUnit; rate: string }

const EMPTY: Omit<Line, 'key'> = { name: '', detail: '', per: 'job', qty: '1', rate: '' }

/** A quotation as rows of work. The sum below is a preview; the server works it out again. */
export function QuoteForm({ start, offers, today }: { start: QuoteStart; offers: Offer[]; today: string }) {
  const t = useT()
  const [next, setNext] = useState(1000)
  const key = () => { setNext((n) => n + 1); return next }
  const [lines, setLines] = useState<Line[]>(() => (start.lines.length > 0 ? start.lines : [EMPTY]).map((l, i) => ({ ...l, key: i })))
  const [stages, setStages] = useState<Stage[]>(() => start.stages.map((s, i) => ({ ...s, key: i })))
  const [gst, setGst] = useState(start.gst)
  const setLine = (k: number, change: Partial<Line>) => setLines((all) => all.map((l) => (l.key === k ? { ...l, ...change } : l)))
  const setStage = (k: number, change: Partial<Stage>) => setStages((all) => all.map((s) => (s.key === k ? { ...s, ...change } : s)))
  const add = (line: Omit<Line, 'key'>) => { const k = key(); setLines((all) => [...all.filter((l) => l.name || l.rate), { ...line, key: k }]) }
  const paise = (rate: string) => Math.round((Number(rate) || 0) * 100)
  const sum = quoteTotal(lines.map((l) => ({ qty: Math.min(Number(l.qty) || 0, 1e7), ratePaise: Math.min(paise(l.rate), 1e11) })), Math.round((Number(gst) || 0) * 100))
  const share = stages.reduce((n, s) => n + (Number(s.percent) || 0), 0)
  return (
    <ActionForm action={saveQuote} className="space-y-7">
      {start.quote && <input type="hidden" name="quote" value={start.quote} />}{start.replaces && <input type="hidden" name="replaces" value={start.replaces} />}{start.enquiry && <input type="hidden" name="enquiry" value={start.enquiry} />}
      <section className="grid gap-4 sm:grid-cols-2">
        <Field label={t('quotes.customer')} name="name" required maxLength={80} defaultValue={start.name} />
        <Field label={t('book.phone')} name="phone" type="tel" inputMode="tel" required defaultValue={start.phone} />
        <Field label={t('quotes.work')} name="title" required maxLength={120} defaultValue={start.title} hint={t('quotes.workHelp')} />
        <Field label={t('quotes.place')} name="place" maxLength={200} defaultValue={start.place} />
      </section>

      <section aria-labelledby="lines">
        <h2 id="lines" className="text-xl font-bold">{t('quotes.lines')}</h2>
        {offers.length > 0 && <div className="mt-3"><p className="mb-2 text-ink-soft">{t('quotes.fromOffers')}</p><ul className="flex flex-wrap gap-2">{offers.map((o, i) => <li key={i}><Button type="button" size="sm" variant="secondary" disabled={lines.length >= MAX_QUOTE_LINES} onClick={() => add({ ...o, qty: '1' })}><Plus aria-hidden />{o.name}</Button></li>)}</ul></div>}
        <ol className="mt-4 space-y-4">
          {lines.map((l, i) => (
            <li key={l.key} className="card rounded-xl p-4">
              <div className="flex items-end gap-3">
                <Field className="flex-1" label={`${i + 1}. ${t('quotes.lineName')}`} name="line_name" required maxLength={200} value={l.name} onChange={(e) => setLine(l.key, { name: e.target.value })} />
                {lines.length > 1 && <Button type="button" variant="quiet" aria-label={`${t('common.remove')}: ${l.name || i + 1}`} onClick={() => setLines((all) => all.filter((x) => x.key !== l.key))}><Trash2 aria-hidden /></Button>}
              </div>
              <Field className="mt-3" label={t('quotes.lineDetail')} name="line_detail" maxLength={500} value={l.detail} onChange={(e) => setLine(l.key, { detail: e.target.value })} />
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:items-end">
                <Field label={t('quotes.qty')} name="line_qty" type="number" inputMode="decimal" min="0.01" max="10000000" step="0.01" required value={l.qty} onChange={(e) => setLine(l.key, { qty: e.target.value })} />
                <SelectField label={t('trades.priceFor')} name="line_per" value={l.per} onChange={(e) => setLine(l.key, { per: e.target.value as PriceUnit })}>{PRICE_UNITS.map((u) => <option key={u} value={u}>{t(`trades.per.${u}`)}</option>)}</SelectField>
                <Field label={t('quotes.rate')} name="line_rate" type="number" inputMode="decimal" min="0.01" max="1000000000" step="0.01" required value={l.rate} onChange={(e) => setLine(l.key, { rate: e.target.value })} />
                <p className="tnum pb-2.5 text-right text-lg font-bold">{billRupees(quoteTotal([{ qty: Math.min(Number(l.qty) || 0, 1e7), ratePaise: Math.min(paise(l.rate), 1e11) }], 0).total)}</p>
              </div>
            </li>
          ))}
        </ol>
        {lines.length < MAX_QUOTE_LINES && <Button type="button" variant="secondary" className="mt-4" onClick={() => { const k = key(); setLines((all) => [...all, { ...EMPTY, key: k }]) }}><Plus aria-hidden />{t('quotes.addLine')}</Button>}
      </section>

      <section className="card rounded-xl p-5">
        <Field label={t('quotes.gst')} name="gst" type="number" inputMode="decimal" min="0" max="40" step="0.01" value={gst} onChange={(e) => setGst(e.target.value)} hint={t('quotes.gstHelp')} className="max-w-xs" />
        <dl className="tnum mt-4 divide-y divide-line" aria-live="polite">
          {sum.gst > 0 && <><div className="flex justify-between gap-4 py-2"><dt>{t('quotes.subtotal')}</dt><dd>{billRupees(sum.subtotal)}</dd></div><div className="flex justify-between gap-4 py-2"><dt>GST</dt><dd>{billRupees(sum.gst)}</dd></div></>}
          <div className="flex justify-between gap-4 py-2 text-2xl font-extrabold"><dt>{t('invoice.total')}</dt><dd>{billRupees(sum.total)}</dd></div>
        </dl>
      </section>

      <section aria-labelledby="stages">
        <h2 id="stages" className="text-xl font-bold">{t('quotes.stages')}</h2>
        <p className="text-ink-soft">{t('quotes.stagesHelp')}</p>
        <ol className="mt-3 space-y-3">
          {stages.map((s, i) => (
            <li key={s.key} className="flex items-end gap-3">
              <Field className="flex-1" label={`${i + 1}. ${t('quotes.stageName')}`} name="stage_name" required maxLength={120} value={s.name} onChange={(e) => setStage(s.key, { name: e.target.value })} />
              <Field className="w-24" label="%" name="stage_percent" type="number" inputMode="decimal" min="0.01" max="100" step="0.01" required value={s.percent} onChange={(e) => setStage(s.key, { percent: e.target.value })} />
              <Button type="button" variant="quiet" aria-label={`${t('common.remove')}: ${s.name || i + 1}`} onClick={() => setStages((all) => all.filter((x) => x.key !== s.key))}><Trash2 aria-hidden /></Button>
            </li>
          ))}
        </ol>
        {stages.length > 0 && Math.abs(share - 100) > 0.001 && <p className="mt-2 font-medium text-danger">{t('quotes.badStages')} ({share.toLocaleString('en-IN', { maximumFractionDigits: 2 })}%)</p>}
        {stages.length < MAX_QUOTE_STAGES && <Button type="button" variant="secondary" className="mt-3" onClick={() => { const k = key(); setStages((all) => [...all, { key: k, name: '', percent: String(Math.max(0, 100 - share) || '') }]) }}><Plus aria-hidden />{t('quotes.addStage')}</Button>}
      </section>

      <section className="space-y-4">
        <TextField label={t('quotes.terms')} name="terms" maxLength={4000} rows={5} defaultValue={start.terms} hint={t('quotes.termsHelp')} />
        <Field label={t('quotes.valid')} name="valid" type="date" required min={today} defaultValue={start.valid} className="max-w-xs" />
      </section>
      <SubmitButton block size="lg">{t('quotes.save')}</SubmitButton>
    </ActionForm>
  )
}
