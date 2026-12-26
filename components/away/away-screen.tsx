'use client'
import { CalendarCheck, MapPin, Phone, Plus, RefreshCw, WifiOff } from 'lucide-react'
import { useSyncExternalStore } from 'react'
import { LeadForm } from '@/components/away/lead-form'
import { QueuedLeads } from '@/components/away/queued-leads'
import { SubmitButton } from '@/components/forms/action-form'
import { Field, SelectField, TextField } from '@/components/forms/field'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { Sheet } from '@/components/ui/sheet'
import { useAway, useOnline } from '@/lib/client/phone-store'
import { directionsUrl } from '@/lib/domain/maps'
import { nextDate, visitsOn, type AwayData } from '@/lib/domain/offline'
import { localDate, showDate, showDateTime } from '@/lib/domain/time'
import { showTime } from '@/lib/domain/visits'
import { useT } from '@/lib/i18n/client'
import { cn } from '@/lib/utils'

const never = () => () => {}

function Visit({ v, first }: { v: AwayData['visits'][number]; first?: boolean }) {
  const t = useT()
  return (
    <li className={cn('p-5', first ? 'survey rounded-xl bg-accent text-on-accent shadow-lift' : 'card')}>
      <div className="flex items-start justify-between gap-3">
        <p className="tnum wide text-4xl leading-none font-extrabold">{showTime(v.from)}</p>
        <Chip>{t(`visit.${v.status}`)}</Chip>
      </div>
      <p className="mt-3 text-2xl leading-tight font-bold">{v.lead}</p>
      {v.agent && <p>{v.agent}</p>}
      <ul className="mt-3 space-y-2">
        {v.plots.map((p) => (
          <li key={p.code} className="flex flex-wrap items-center justify-between gap-2">
            <span className="tnum"><b>{p.code}</b> · {p.size}<br />{p.place}</span>
            {p.lat !== null && p.lng !== null && <Button asChild size="sm" variant={first ? 'inverse' : 'secondary'}><a href={directionsUrl(p.lat, p.lng)} target="_blank" rel="noreferrer"><MapPin />{t('visits.directions')}</a></Button>}
          </li>
        ))}
      </ul>
      {v.phone && <Button asChild block className="mt-4" variant={first ? 'inverse' : 'secondary'}><a href={`tel:${v.phone}`}><Phone />{t('leads.call')}</a></Button>}
    </li>
  )
}

/** The day without a network, from this phone's own copy. */
export function AwayScreen() {
  const t = useT()
  const data = useAway()
  const online = useOnline()
  // The saved page is drawn before this phone's copy is read, so nothing personal is ever part of it.
  const ready = useSyncExternalStore(never, () => true, () => false)
  if (!ready) return null
  const today = data && localDate(new Date(), data.zone)
  const days = data && today ? ([['away.today', visitsOn(data, today)], ['away.tomorrow', visitsOn(data, nextDate(today))]] as const) : []

  return (
    <main className="mx-auto max-w-xl px-4 pt-6 pb-16">
      <div className={cn('mb-6 flex items-center justify-between gap-3 rounded-lg px-4 py-3', online ? 'bg-success-soft text-success' : 'bg-warning-soft text-warning')} role="status">
        <p className="flex items-center gap-2 leading-snug font-medium">{!online && <WifiOff className="size-5 shrink-0" aria-hidden />}{t(online ? 'away.back' : 'offline.title')}</p>
        {/* A plain link: the app must load again from the network. */}
        <Button asChild size="sm" variant="secondary"><a href="/app"><RefreshCw />{t('away.open')}</a></Button>
      </div>
      {!data || !today ? <><h1 className="text-3xl font-extrabold">{t('offline.title')}</h1><p className="mt-2 text-ink-soft">{t('away.nothingSaved')}</p></> : (
        <>
          <h1 className="text-[2.125rem] leading-[1.1] font-extrabold">{showDate(today, t.lang)}</h1>
          <p className="mt-1 mb-6 text-ink-soft">{t('away.savedAt', { time: showDateTime(data.savedAt, data.zone, t.lang) })}</p>
          <QueuedLeads />
          <Sheet title={t('nav.add')} trigger={<Button block size="lg" variant="secondary" className="mb-7"><Plus />{t('nav.add')}</Button>}>
            <p className="mb-4 rounded-md bg-warning-soft px-4 py-3 font-medium text-warning">{t('away.formHelp')}</p>
            <LeadForm away member={data.member}>
              <Field label={t('leads.phone')} name="phone" type="tel" inputMode="tel" required autoComplete="off" />
              <Field label={t('leads.name')} name="name" required maxLength={120} autoComplete="off" />
              <SelectField label={t('leads.interest')} name="interest" required defaultValue="">
                <option value="" disabled>{t('common.choose')}</option>
                <optgroup label={t('nav.areas')}>{data.areas.map((a) => <option key={a.id} value={`area:${a.id}`}>{a.name}</option>)}</optgroup>
                {data.plots.length > 0 && <optgroup label={t('nav.plots')}>{data.plots.map((p) => <option key={p.id} value={`plot:${p.id}`}>{p.code} · {p.size} · {p.place}</option>)}</optgroup>}
              </SelectField>
              <TextField label={t('leads.note')} name="note" maxLength={1000} rows={3} />
              <SubmitButton block size="lg">{t('leads.save')}</SubmitButton>
            </LeadForm>
          </Sheet>
          {days.map(([title, visits], day) => (day === 0 || visits.length > 0) && (
            <section key={title} className="mb-7">
              <h2 className="mb-3 text-xl font-bold">{t(title)}</h2>
              {visits.length === 0 ? <p className="card flex items-center gap-3 p-5 text-ink-soft"><CalendarCheck className="size-6 shrink-0" aria-hidden />{t('away.noVisits')}</p>
                : <ul className="space-y-3">{visits.map((v, i) => <Visit key={v.id} v={v} first={day === 0 && i === 0} />)}</ul>}
            </section>
          ))}
          {data.plots.length > 0 && (
            <details className="card p-4">
              <summary className="min-h-11 cursor-pointer content-center text-xl font-bold">{t('away.plots', { n: data.plots.length })}</summary>
              <ul className="mt-2 divide-y divide-line">{data.plots.map((p) => <li key={p.id} className="tnum flex justify-between gap-4 py-3 leading-snug"><span><b>{p.code}</b> · {p.size}<br /><span className="text-ink-soft">{p.place}</span></span><b>{p.price}</b></li>)}</ul>
            </details>
          )}
        </>
      )}
    </main>
  )
}
