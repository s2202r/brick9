import { FileText, Navigation, Phone } from 'lucide-react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { z } from 'zod'
import { CareChip, PlanChip } from '@/components/care/care-chip'
import { CareLink } from '@/components/care/care-link'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { Field, SelectField, TextField } from '@/components/forms/field'
import { FileField } from '@/components/forms/file-field'
import { FormSheet } from '@/components/forms/form-sheet'
import { PointField } from '@/components/forms/point-field'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { PageTitle, PermissionDenied } from '@/components/ui/states'
import { CARE_TYPES, HOURS, MONTHS, PAPERS, type CarePaper, type Hours, type Months, type PlanKind } from '@/lib/domain/care'
import { directionsUrl } from '@/lib/domain/maps'
import { formatRupees } from '@/lib/domain/money'
import { localDate, showDate, showDateTime } from '@/lib/domain/time'
import { staffPage } from '@/lib/server/access'
import { addCarePaper, closeCareLinks, moveCarePlan, newCareJob, saveCarePlan, saveCareProperty, setPlanCaretaker } from '@/lib/server/care'
import { getT, pageTitle } from '@/lib/server/lang'
import { areaOptions } from '@/lib/server/plot-options'
import { getSite } from '@/lib/server/site'
import { timeZoneOf } from '@/lib/server/time'
import { cn } from '@/lib/utils'

export const generateMetadata = pageTitle('nav.care')

export default async function CareProperty({ params }: { params: Promise<{ site: string; id: string }> }) {
  const t = await getT()
  const { site: segment, id } = await params
  const site = await getSite(segment)
  const staff = await staffPage(site, ['owner', 'manager'])
  if (!staff) return <PermissionDenied />
  if (!z.uuid().safeParse(id).success) notFound()
  const { db } = staff
  const [property, papers, plans, jobs, services, dues, areas, zone, people] = await Promise.all([
    db.from('care_properties').select('*, locations(name_en, name_hi), care_clients(id, name, phone, seen_at, erased_at)').eq('tenant_id', site.tenantId).eq('id', id).maybeSingle(),
    db.from('care_papers').select('id, kind, created_at').eq('tenant_id', site.tenantId).eq('property_id', id).order('created_at'),
    db.from('care_plans').select('id, kind, caretaker_id, hours, name, months, price_paise, next_on, status, accepted_by, accepted_at').eq('tenant_id', site.tenantId).eq('property_id', id).order('created_at', { ascending: false }),
    db.from('care_jobs').select('id, name, status, due_on, created_at').eq('tenant_id', site.tenantId).eq('property_id', id).order('created_at', { ascending: false }).limit(200),
    db.from('care_services').select('id, kind, name, price_paise, months').eq('tenant_id', site.tenantId).eq('is_active', true).order('price_paise'),
    db.rpc('care_dues', { p_tenant: site.tenantId }), areaOptions(staff), timeZoneOf(site.tenantId),
    db.from('care_caretakers').select('id, name').eq('tenant_id', site.tenantId).eq('is_active', true).order('name'),
  ])
  const failed = property.error ?? papers.error ?? plans.error ?? jobs.error ?? services.error ?? dues.error ?? people.error
  if (failed) throw new Error(failed.message)
  const p = property.data
  if (!p || !p.care_clients) notFound()
  const c = p.care_clients
  const today = localDate(new Date(), zone)
  const due = new Map(dues.data!.map((d) => [d.job_id, d.due_paise]))
  const has = (kind: CarePaper) => papers.data!.some((x) => x.kind === kind)
  const live = plans.data!.filter((x) => x.status !== 'ended')
  const first = (kind: string) => services.data!.find((s) => s.kind === kind)
  const rupees = (paise: number | null | undefined) => (paise ? paise / 100 : undefined)
  const h2 = 'text-xl font-bold'
  const planFields = (kind: PlanKind, x?: (typeof live)[number]) => (
    <>
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="property" value={p.id} />{x && <input type="hidden" name="plan" value={x.id} />}
      <Field label={t('care.serviceName')} name="name" required minLength={2} maxLength={80} defaultValue={x?.name ?? first(kind)?.name ?? t(`care.kind.${kind}`)} />
      {kind === 'care' && <SelectField label={t('care.every')} name="months" defaultValue={x?.months ?? first('care')?.months ?? 1}>{MONTHS.map((m) => <option key={m} value={m}>{t(`care.months.${m}`)}</option>)}</SelectField>}
      <Field label={t(kind === 'care' ? 'care.pricePerVisit' : 'care.pricePerMonth')} name="price" type="number" inputMode="decimal" min={1} step="any" required defaultValue={rupees(x?.price_paise ?? first(kind)?.price_paise)} />
      <Field label={t(kind === 'care' ? 'care.firstVisit' : 'care.firstReport')} name="next" type="date" required min={today} defaultValue={x?.next_on && x.next_on >= today ? x.next_on : today} />
      {x?.accepted_at && <p className="text-ink-soft">{t('care.planChange')}</p>}
    </>
  )
  const move = (plan: string, to: string, label: string, variant: 'secondary' | 'danger' = 'secondary') => (
    <ActionForm action={moveCarePlan} confirm={to === 'ended' ? t('care.endAsk') : undefined}><input type="hidden" name="plan" value={plan} /><input type="hidden" name="to" value={to} /><SubmitButton size="sm" variant={variant}>{label}</SubmitButton></ActionForm>
  )
  return (
    <>
      <PageTitle wide title={p.label} help={[t(`type.${p.property_type}`), c.name, t.place(p.locations)].filter(Boolean).join(' · ')} action={<Button asChild variant="secondary"><Link href="/app/care">{t('nav.care')}</Link></Button>} />
      <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr] lg:items-start">
        <div className="space-y-8">
          <section>
            <div className="flex flex-wrap items-center justify-between gap-3"><h2 className={h2}>{t('care.jobs')}</h2>
              <FormSheet title={t('care.newJob')} trigger={<Button>{t('care.newJob')}</Button>} action={newCareJob} submit={t('care.saveQuote')}>
                <input type="hidden" name="property" value={p.id} />
                <SelectField label={t('care.kindLabel')} name="kind" defaultValue={jobs.data!.length === 0 ? 'check' : 'work'}><option value="check">{t('care.kind.check')}</option><option value="work">{t('care.kind.work')}</option></SelectField>
                <Field label={t('care.serviceName')} name="name" required minLength={2} maxLength={80} list="care-services" defaultValue={jobs.data!.length === 0 ? (first('check')?.name ?? t('care.kind.check')) : ''} />
                <datalist id="care-services">{services.data!.filter((s) => s.kind === 'check' || s.kind === 'work').map((s) => <option key={s.id} value={s.name} />)}</datalist>
                <TextField label={t('care.noteForAgent')} name="note" maxLength={1000} rows={2} />
                <Field label={t('care.price')} name="price" type="number" inputMode="decimal" min={1} step="any" required defaultValue={jobs.data!.length === 0 ? rupees(first('check')?.price_paise) : undefined} />
                <TextField label={t('care.quoteWords')} name="words" maxLength={1000} rows={3} hint={t('care.quoteWordsHelp')} />
              </FormSheet>
            </div>
            {jobs.data!.length === 0 ? <p className="mt-2 text-ink-soft">{t('care.noJobs')}</p> : (
              <ul className="mt-3 panel">
                {jobs.data!.map((j) => (
                  <li key={j.id}><Link href={`/app/care/jobs/${j.id}`} className="flex min-h-16 items-center justify-between gap-3 py-3 leading-snug"><span className="min-w-0"><span className="block font-semibold">{j.name}</span><span className="tnum block text-ink-soft">{showDate(j.due_on ?? localDate(new Date(j.created_at), zone), t.lang)}{(due.get(j.id) ?? 0) > 0 && <> · <b className="text-warning">{t('care.dueN', { amount: formatRupees(due.get(j.id)!) })}</b></>}</span></span><CareChip step={j.status} t={t} /></Link></li>
                ))}
              </ul>
            )}
          </section>
          <section>
            <div className="flex flex-wrap items-center justify-between gap-3"><h2 className={h2}>{t('care.kind.care')}</h2><span className="flex flex-wrap gap-2">{(['care', 'caretaker'] as const).filter((k) => !live.some((x) => x.kind === k)).map((k) => <FormSheet key={k} title={t(k === 'care' ? 'care.newPlan' : 'care.newCaretaker')} trigger={<Button size="sm" variant="secondary">{t(k === 'care' ? 'care.newPlan' : 'care.newCaretaker')}</Button>} action={saveCarePlan} submit={t('care.saveQuote')}>{planFields(k)}</FormSheet>)}</span></div>
            {live.length === 0 && <p className="mt-2 text-ink-soft">{t('care.noPlan')}</p>}
            {live.map((x) => (
              <div key={x.id} className="card mt-3 rounded-lg p-4">
                <div className="flex items-start justify-between gap-3"><p className="leading-snug"><span className="block text-lg font-bold">{x.name}</span><span className="tnum text-ink-soft">{[t(`care.months.${x.months as Months}`), x.price_paise && formatRupees(x.price_paise)].filter(Boolean).join(' · ')}</span></p><PlanChip step={x.status} t={t} /></div>
                {x.next_on && <p className="tnum mt-2">{t('care.nextVisit')}: <b>{showDate(x.next_on, t.lang)}</b></p>}
                {x.kind === 'caretaker' && <p className={cn('mt-2', !x.caretaker_id && x.status === 'active' && 'font-medium text-warning')}>{x.caretaker_id ? <>{t('care.caretaker')}: <b>{people.data!.find((k) => k.id === x.caretaker_id)?.name}</b> · {t(`care.hours.${x.hours as Hours}`)}</> : t('care.noCaretaker')}</p>}
                {x.status === 'offered' && <p className="mt-2 text-ink-soft">{t('care.waitYes')}</p>}
                <div className="mt-4 flex flex-wrap gap-2">
                  <FormSheet title={x.name} trigger={<Button size="sm" variant={x.status === 'requested' ? 'primary' : 'secondary'}>{t(x.status === 'requested' ? 'care.givePrice' : 'common.edit')}</Button>} action={saveCarePlan} submit={t('common.save')}>{planFields(x.kind as PlanKind, x)}</FormSheet>
                  {x.status === 'offered' && <FormSheet title={t('care.saidYes')} trigger={<Button size="sm" variant="secondary">{t('care.saidYes')}</Button>} action={moveCarePlan} submit={t('common.save')}><input type="hidden" name="plan" value={x.id} /><input type="hidden" name="to" value="active" /><Field label={t('care.saidHow')} name="said" required minLength={3} maxLength={300} hint={t('care.saidHelp')} /></FormSheet>}
                  {x.kind === 'caretaker' && x.status !== 'requested' && (people.data!.length === 0 ? <Button asChild size="sm" variant="secondary"><Link href="/app/care/caretakers">{t('care.addCaretaker')}</Link></Button> : (
                    <FormSheet title={t('care.pickCaretaker')} trigger={<Button size="sm" variant={x.caretaker_id ? 'secondary' : 'primary'}>{t('care.pickCaretaker')}</Button>} action={setPlanCaretaker} submit={t('common.save')}>
                      <input type="hidden" name="plan" value={x.id} />
                      <SelectField label={t('care.caretaker')} name="caretaker" required defaultValue={x.caretaker_id ?? ''}><option value="" disabled>{t('common.choose')}</option>{people.data!.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}</SelectField>
                      <SelectField label={t('care.hoursLabel')} name="hours" defaultValue={x.hours ?? 'live_in'}>{HOURS.map((h) => <option key={h} value={h}>{t(`care.hours.${h}`)}</option>)}</SelectField>
                      <p className="text-ink-soft">{t('care.pickHelp')}</p>
                    </FormSheet>
                  ))}
                  {x.status === 'active' && move(x.id, 'paused', t('care.pause'))}
                  {x.status === 'paused' && move(x.id, 'active', t('care.resume'))}
                  {move(x.id, 'ended', t('care.end'), 'danger')}
                </div>
              </div>
            ))}
          </section>
        </div>
        <div className="space-y-6">
          <section className="card rounded-xl p-5">
            <h2 className={h2}>{t('care.client')}</h2>
            <p className="mt-2 text-lg font-semibold">{c.name}</p>
            {c.phone && <p className="tnum text-ink-soft">{c.phone}</p>}
            {c.seen_at && <p className="tnum text-ink-soft">{t('care.seen', { when: showDateTime(c.seen_at, zone, t.lang) })}</p>}
            {!c.erased_at && (
              <div className="mt-4 space-y-3">
                <Button asChild block variant="secondary"><a href={`tel:${c.phone}`}><Phone />{t('home.call')}</a></Button>
                <CareLink client={c.id} />
                <p className="text-ink-soft">{t('care.linkHelp')}</p>
                <ActionForm action={closeCareLinks} confirm={t('care.closeAsk')}><input type="hidden" name="client" value={c.id} /><SubmitButton variant="quiet" size="sm">{t('care.closeLinks')}</SubmitButton></ActionForm>
              </div>
            )}
          </section>
          <section className="card rounded-xl p-5">
            <h2 className={h2}>{t('care.papers')}</h2>
            <p className="mt-1 text-ink-soft">{t('care.papersHelp')}</p>
            <ul className="mt-3 space-y-2">
              {(['ownership', 'permission'] as const).map((k) => <li key={k} className="flex items-center justify-between gap-3"><span className="font-medium">{t(`care.paper.${k}`)}</span><Chip tone={has(k) ? 'success' : 'warning'}>{t(has(k) ? 'care.onFile' : k === 'ownership' ? 'care.missing' : 'care.orPage')}</Chip></li>)}
            </ul>
            {papers.data!.length > 0 && <ul className="mt-3 border-t border-line pt-2">{papers.data!.map((x) => <li key={x.id}><a href={`/app/care/file/paper/${x.id}`} target="_blank" rel="noreferrer" className="flex min-h-11 items-center gap-2 font-medium text-accent-text underline underline-offset-4"><FileText className="size-5 shrink-0" aria-hidden />{t(`care.paper.${x.kind as CarePaper}`)}<span className="tnum font-normal text-ink-soft no-underline">{showDateTime(x.created_at, zone, t.lang)}</span></a></li>)}</ul>}
            <div className="mt-4"><FormSheet title={t('care.addPaper')} trigger={<Button block variant="secondary">{t('care.addPaper')}</Button>} action={addCarePaper} submit={t('common.save')}>
              <input type="hidden" name="property" value={p.id} />
              <SelectField label={t('care.paperKind')} name="kind" defaultValue={PAPERS.find((k) => !has(k)) ?? 'other'}>{PAPERS.map((k) => <option key={k} value={k}>{t(`care.paper.${k}`)}</option>)}</SelectField>
              <FileField label={t('care.file')} name="file" accept="application/pdf,image/*" hint={t('care.fileHelp')} />
            </FormSheet></div>
          </section>
          <section className="card rounded-xl p-5">
            <div className="flex items-center justify-between gap-3"><h2 className={h2}>{t('care.about')}</h2>
              <FormSheet title={t('care.about')} trigger={<Button size="sm" variant="secondary">{t('common.edit')}</Button>} action={saveCareProperty} submit={t('common.save')}>
                <input type="hidden" name="property" value={p.id} />
                <SelectField label={t('enq.type')} name="type" defaultValue={p.property_type}>{CARE_TYPES.map((k) => <option key={k} value={k}>{t(`type.${k}`)}</option>)}</SelectField>
                <Field label={t('care.label')} name="label" required maxLength={160} defaultValue={p.label} hint={t('care.labelHelp')} />
                <SelectField label={t('enq.area')} name="area" defaultValue={p.location_id ?? ''}><option value="">{t('enq.any')}</option>{areas.map((a) => <option key={a.id} value={a.id}>{a.name}, {a.city}</option>)}</SelectField>
                <TextField label={t('care.details')} name="details" maxLength={1000} rows={4} defaultValue={p.details} hint={t('care.detailsHelp')} />
                <p className="text-ink-soft">{t('care.pointHelp')}</p>
                <PointField optional value={p.lat === null ? '' : `${p.lat}, ${p.lng}`} />
              </FormSheet>
            </div>
            {p.details && <p className="mt-3 whitespace-pre-line wrap-anywhere">{p.details}</p>}
            {p.lat !== null && p.lng !== null ? <Button asChild block variant="secondary" className="mt-4"><a href={directionsUrl(p.lat, p.lng)} target="_blank" rel="noreferrer"><Navigation />{t('care.directions')}</a></Button> : <p className="mt-3 text-ink-soft">{t('care.noPoint')}</p>}
          </section>
          <section className="card rounded-xl p-5"><h2 className={h2}>{t('care.sell')}</h2><p className="mt-1 text-ink-soft">{t('care.sellHelp')}</p><Button asChild block variant="secondary" className="mt-4"><Link href="/app/plots/new">{t('plots.add')}</Link></Button></section>
        </div>
      </div>
    </>
  )
}
