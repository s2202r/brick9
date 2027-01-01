import { FileText, MapPin, Navigation } from 'lucide-react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { z } from 'zod'
import { CareChip } from '@/components/care/care-chip'
import { besideLast, CareReport } from '@/components/care/care-report'
import { ArriveButton, TakePhoto } from '@/components/care/on-site'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { CheckField, Field, SelectField, TextField } from '@/components/forms/field'
import { FileField } from '@/components/forms/file-field'
import { FormSheet } from '@/components/forms/form-sheet'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { LiveRefresh } from '@/components/ui/live-refresh'
import { PageTitle, PermissionDenied } from '@/components/ui/states'
import { ANSWERS, itemsOf, METHODS, neededSpots, reportGaps, spotsOf, type CareKind, type CareStep, type CareType } from '@/lib/domain/care'
import { directionsUrl } from '@/lib/domain/maps'
import { formatRupees } from '@/lib/domain/money'
import { localDate, showDate } from '@/lib/domain/time'
import { staffPage } from '@/lib/server/access'
import { acceptCareJob, addCareCost, addCareReceipt, assignCareJob, cancelCareJob, carePlaceReason, quoteCareJob, removeCareCost, removeCarePhoto, returnCareJob, saveCareReport, sendCareReport, startCareJob } from '@/lib/server/care'
import { getT, pageTitle } from '@/lib/server/lang'
import { platformTerms } from '@/lib/server/public'
import { getSite } from '@/lib/server/site'
import { timeZoneOf } from '@/lib/server/time'
import { cn } from '@/lib/utils'
import { fileLink } from '@/lib/server/files'

export const generateMetadata = pageTitle('nav.care')

const ROAD: CareStep[][] = [['requested', 'quoted'], ['accepted'], ['assigned', 'started'], ['submitted'], ['sent']]

export default async function CareJob({ params }: { params: Promise<{ site: string; id: string }> }) {
  const t = await getT()
  const { site: segment, id } = await params
  const site = await getSite(segment)
  const staff = await staffPage(site)
  if (!staff) return <PermissionDenied />
  if (!z.uuid().safeParse(id).success) notFound()
  const { db, membership } = staff
  const office = membership.role !== 'agent'
  const { data: j, error } = await db.from('care_jobs').select('*, care_properties(id, property_type, label, details, lat, lng, locations(name_en, name_hi))').eq('tenant_id', site.tenantId).eq('id', id).maybeSingle()
  if (error) throw new Error(error.message)
  // Once the report is out, an agent has no more business with this property.
  if (!j) notFound()
  const kind = j.kind as CareKind
  const status = j.status as CareStep
  const [answers, photos, last, layout, team, bill, costs, receipts, dues, zone, terms] = await Promise.all([
    db.from('care_answers').select('item, answer, note').eq('job_id', id),
    db.from('care_photos').select('id, spot, path, created_at').eq('job_id', id).order('created_at'),
    db.from('care_jobs').select('id, sent_at, care_photos(id, spot, path, created_at)').eq('tenant_id', site.tenantId).eq('property_id', j.property_id).eq('status', 'sent').in('kind', ['check', 'care']).neq('id', id).lt('created_at', j.created_at).order('sent_at', { ascending: false }).limit(1).maybeSingle(),
    db.from('care_papers').select('id').eq('tenant_id', site.tenantId).eq('property_id', j.property_id).eq('kind', 'layout').order('created_at', { ascending: false }).limit(3),
    db.from('memberships').select('id, display_name, role, status').eq('tenant_id', site.tenantId).order('display_name'),
    office ? db.from('care_bills').select('price_paise, words, accepted_at, accepted_by, accepted_text').eq('job_id', id).maybeSingle() : { data: null, error: null },
    office ? db.from('care_costs').select('id, name, amount_paise, status, path').eq('job_id', id).order('created_at') : { data: [], error: null },
    office ? db.from('care_receipts').select('id, amount_paise, method, received_on, note').eq('job_id', id).order('created_at') : { data: [], error: null },
    office ? db.rpc('care_dues', { p_tenant: site.tenantId }) : { data: [], error: null },
    timeZoneOf(site.tenantId), platformTerms(),
  ])
  const failed = answers.error ?? photos.error ?? last.error ?? layout.error ?? team.error ?? bill.error ?? costs.error ?? receipts.error ?? dues.error
  if (failed) throw new Error(failed.message)
  const p = j.care_properties
  const type = (p?.property_type ?? 'plot') as CareType
  const old = kind === 'work' ? [] : (last.data?.care_photos ?? [])
  const paths = [...photos.data!, ...old].map((x) => x.path)
  const signed = paths.length > 0 ? (await db.storage.from('care').createSignedUrls(paths, 600)).data ?? [] : []
  const urls = new Map(signed.map((s) => [s.path, fileLink(s.signedUrl)]))
  const seen = (rows: { id: string; spot: string; path: string; created_at: string }[]) => rows.map((x) => ({ id: x.id, spot: x.spot, at: x.created_at, url: urls.get(x.path) ?? '' }))
  const [now, before] = [seen(photos.data!), seen(old)]
  const names = new Map(team.data!.map((m) => [m.id, m.display_name]))
  const today = localDate(new Date(), zone)
  const due = dues.data!.find((d) => d.job_id === id)?.due_paise ?? 0
  const mine = j.agent_membership_id === membership.id
  const writes = j.arrived_at !== null && ((status === 'started' && (mine || office)) || (status === 'submitted' && office))
  const gaps = reportGaps(kind, type, answers.data!, now.map((x) => x.spot), j.summary)
  const given = new Map(answers.data!.map((a) => [a.item, a]))
  const hidden = <input type="hidden" name="job" value={id} />
  const at = ROAD.findIndex((s) => s.includes(status))
  const credits = terms.care[kind]
  const report = <CareReport t={t} zone={zone} tenant={site.name} kind={kind} type={type} by={names.get(j.agent_membership_id ?? '') ?? null} arrived={j.arrived_at} distance={j.distance_m} placeReason={j.place_reason} summary={j.summary} answers={answers.data!} photos={besideLast(now, before)} />
  const quote = (
    <FormSheet title={t('care.givePrice')} trigger={<Button block={status === 'requested'} size={status === 'requested' ? 'lg' : 'sm'} variant={status === 'requested' ? 'primary' : 'secondary'}>{t(status === 'requested' ? 'care.givePrice' : 'care.changePrice')}</Button>} action={quoteCareJob} submit={t('care.saveQuote')}>
      {hidden}<Field label={t('care.price')} name="price" type="number" inputMode="decimal" min={1} step="any" required defaultValue={bill.data ? bill.data.price_paise / 100 : undefined} />
      <TextField label={t('care.quoteWords')} name="words" maxLength={1000} rows={3} defaultValue={bill.data?.words} hint={t('care.quoteWordsHelp')} />
    </FormSheet>
  )
  const assign = (
    <FormSheet title={t('care.assign')} trigger={<Button block={status === 'accepted'} size={status === 'accepted' ? 'lg' : 'sm'} variant={status === 'accepted' ? 'primary' : 'secondary'}>{t(status === 'accepted' ? 'care.assign' : 'care.reassign')}</Button>} action={assignCareJob} submit={t('care.assign')}>
      {hidden}
      <SelectField label={t('care.who')} name="member" required defaultValue={j.agent_membership_id ?? ''}><option value="" disabled>{t('common.choose')}</option>{team.data!.filter((m) => m.status === 'active').map((m) => <option key={m.id} value={m.id}>{m.display_name}</option>)}</SelectField>
      <Field label={t('care.until')} name="due" type="date" required min={today} defaultValue={j.due_on && j.due_on >= today ? j.due_on : today} />
      {status === 'accepted' && <p className="rounded-md bg-sunken px-4 py-3">{credits === 0 ? t('care.creditsNone') : t('care.creditsUse', { n: credits })}</p>}
    </FormSheet>
  )
  const stop = !['sent', 'cancelled'].includes(status) && office && (
    <FormSheet title={t('care.cancel')} trigger={<Button size="sm" variant="quiet">{t('care.cancel')}</Button>} action={cancelCareJob} submit={t('care.cancel')}>
      {hidden}<Field label={t('care.reason')} name="reason" required minLength={3} maxLength={300} />{at >= 2 && <p className="text-ink-soft">{t('care.cancelCredits')}</p>}
    </FormSheet>
  )
  return (
    <>
      {!writes && <LiveRefresh />}
      <PageTitle wide title={j.name} help={[p?.label, t(`type.${type}`), t.place(p?.locations)].filter(Boolean).join(' · ')} action={<CareChip step={status} t={t} />} />
      {status !== 'cancelled' && (
        <ol className="mb-7 grid grid-cols-5 gap-1.5 lg:gap-3">
          {(['price', 'yes', 'visit', 'read', 'sent'] as const).map((k, i) => (
            <li key={k} aria-current={i === at ? 'step' : undefined} className={cn('border-t-4 pt-2 text-base leading-tight', i < at || status === 'sent' ? 'border-success text-ink-soft' : i === at ? 'border-accent font-bold' : 'border-line text-ink-soft')}>{t(`care.road.${k}`)}</li>
          ))}
        </ol>
      )}
      <div className={cn('grid gap-6 lg:items-start', office && 'lg:grid-cols-[1.35fr_1fr]')}>
        <div className="min-w-0 space-y-6">
          {status === 'cancelled' && <p className="rounded-lg bg-sunken px-4 py-4 text-lg">{t('care.cancelled')}{j.cancel_reason && j.cancel_reason !== '—' && `: ${j.cancel_reason}`}</p>}
          {j.back_note && status === 'started' && <p role="status" className="rounded-lg bg-warning-soft px-4 py-3 font-medium text-warning">{t('care.backNote')}: {j.back_note}</p>}
          {(j.note || p?.details || (p && p.lat !== null) || layout.data!.length > 0) && status !== 'sent' && status !== 'cancelled' && (
            <section className="card rounded-xl p-5">
              {j.note && <p className="mb-3 text-lg font-medium whitespace-pre-line wrap-anywhere">{j.note}</p>}
              {p?.details && <p className="whitespace-pre-line text-ink-soft wrap-anywhere">{p.details}</p>}
              <div className="mt-3 flex flex-wrap gap-2">
                {p && p.lat !== null && p.lng !== null && <Button asChild variant="secondary"><a href={directionsUrl(p.lat, p.lng)} target="_blank" rel="noreferrer"><Navigation />{t('care.directions')}</a></Button>}
                {layout.data!.map((x) => <Button key={x.id} asChild variant="secondary"><a href={`/app/care/file/paper/${x.id}`} target="_blank" rel="noreferrer"><FileText />{t('care.paper.layout')}</a></Button>)}
              </div>
            </section>
          )}

          {office && status === 'requested' && <section className="card lit rounded-xl p-5"><h2 className="text-xl font-bold">{t('care.askedTitle')}</h2><p className="mt-1 mb-4 text-ink-soft">{t('care.askedHelp')}</p>{quote}</section>}
          {office && status === 'quoted' && (
            <section className="card lit rounded-xl p-5"><h2 className="text-xl font-bold">{t('care.waitTitle')}</h2><p className="mt-1 mb-4 text-ink-soft">{t('care.waitYes')}</p>
              <div className="flex flex-wrap gap-2">
                <Button asChild><Link href={`/app/care/${p?.id}`}>{t('care.openLink')}</Link></Button>
                <FormSheet title={t('care.saidYes')} trigger={<Button variant="secondary">{t('care.saidYes')}</Button>} action={acceptCareJob} submit={t('common.save')}>{hidden}<Field label={t('care.saidHow')} name="said" required minLength={3} maxLength={300} hint={t('care.saidHelp')} /></FormSheet>
              </div>
            </section>
          )}
          {office && status === 'accepted' && <section className="card lit rounded-xl p-5"><h2 className="text-xl font-bold">{t('care.yesTitle')}</h2><p className="mt-1 mb-4 text-ink-soft">{t('care.yesHelp')}</p>{assign}</section>}
          {status === 'assigned' && (
            <section className="card lit rounded-xl p-5"><h2 className="tnum text-xl font-bold">{names.get(j.agent_membership_id!)}{j.due_on && ` · ${showDate(j.due_on, t.lang)}`}</h2>
              <p className="mt-1 mb-4 text-ink-soft">{t(mine ? 'care.startHelp' : 'care.waitAgent')}</p>
              {mine && <ActionForm action={startCareJob}>{hidden}<SubmitButton block size="lg">{t('care.start')}</SubmitButton></ActionForm>}
            </section>
          )}
          {status === 'started' && !j.arrived_at && (
            <section className="card lit rounded-xl p-5"><h2 className="text-xl font-bold">{t('care.goTitle')}</h2><p className="mt-1 mb-4 text-ink-soft">{t(mine ? 'care.goHelp' : 'care.waitAgent')}</p>
              {mine && <ArriveButton job={id} />}
              {office && <div className="mt-3"><FormSheet title={t('care.noGps')} trigger={<Button variant="quiet" size="sm">{t('care.noGps')}</Button>} action={carePlaceReason} submit={t('common.save')}>{hidden}<Field label={t('care.reason')} name="reason" required minLength={3} maxLength={300} hint={t('care.noGpsHelp')} /></FormSheet></div>}
            </section>
          )}

          {writes && (
            <>
              <section>
                <h2 className="text-xl font-bold">{t('care.photos')}</h2><p className="mt-1 text-ink-soft">{t(kind === 'work' ? 'care.photosWork' : type === 'plot' ? 'care.photosHelp' : 'care.photosHouse')}</p>
                <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                  {spotsOf(kind, type).map((spot) => {
                    const [taken, was] = [now.filter((x) => x.spot === spot), before.find((x) => x.spot === spot)]
                    const name = t(`care.spot.${spot}`)
                    return (
                      <li key={spot} className="card rounded-lg p-3">
                        <p className="mb-2 flex items-center justify-between gap-2 font-semibold">{name}{neededSpots(kind, type).includes(spot) && <Chip tone={taken.length > 0 ? 'success' : 'warning'}>{t(taken.length > 0 ? 'care.taken' : 'care.needed')}</Chip>}</p>
                        <div className="mb-2 grid grid-cols-2 gap-2 empty:hidden">
                          { }
                          {was && spot !== 'problem' && <figure><img src={was.url} alt={`${name}, ${t('care.lastTime')}`} className="aspect-4/3 w-full rounded-sm bg-sunken object-cover opacity-80" /><figcaption className="text-base text-ink-soft">{t('care.standSame')}</figcaption></figure>}
                          {taken.map((x) => (
                            <figure key={x.id}>
                              { }
                              <img src={x.url} alt={name} className="aspect-4/3 w-full rounded-sm bg-sunken object-cover" />
                              <ActionForm action={removeCarePhoto}>{hidden}<input type="hidden" name="photo" value={x.id} /><SubmitButton size="sm" variant="quiet" aria-label={`${t('common.remove')}: ${name}`}>{t('common.remove')}</SubmitButton></ActionForm>
                            </figure>
                          ))}
                        </div>
                        <TakePhoto job={id} property={j.property_id} spot={spot} label={name} />
                      </li>
                    )
                  })}
                </ul>
              </section>
              <ActionForm action={saveCareReport} className="space-y-4">
                {hidden}
                {itemsOf(kind, type).length > 0 && <div><h2 className="text-xl font-bold">{t('care.questions')}</h2><p className="mt-1 text-ink-soft">{t('care.questionsHelp')}</p></div>}
                {itemsOf(kind, type).map((item) => (
                  <fieldset key={item} className="group card rounded-lg p-4">
                    <legend className="contents"><span className="mb-3 block text-lg leading-snug font-semibold">{t(`care.item.${item}`)}</span></legend>
                    <div className="grid grid-cols-3 gap-2">
                      {ANSWERS.map((a) => (
                        <label key={a} className={cn('flex min-h-12 cursor-pointer items-center justify-center rounded-md border border-line-strong/60 px-2 text-center leading-tight font-semibold has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent', { ok: 'has-checked:border-success has-checked:bg-success-soft has-checked:text-success', problem: 'has-checked:border-danger has-checked:bg-danger-soft has-checked:text-danger', unknown: 'has-checked:border-warning has-checked:bg-warning-soft has-checked:text-warning' }[a])}>
                          <input type="radio" name={`a.${item}`} value={a} defaultChecked={given.get(item)?.answer === a} className={cn('sr-only', a !== 'ok' && 'tell')} />{t(`care.pick.${a}`)}
                        </label>
                      ))}
                    </div>
                    <TextField className="mt-3 hidden group-has-[.tell:checked]:block" label={t('care.whatSeen')} name={`n.${item}`} rows={2} maxLength={500} defaultValue={given.get(item)?.note} />
                  </fieldset>
                ))}
                <TextField label={t(kind === 'work' ? 'care.workDone' : 'care.summary')} name="summary" rows={3} maxLength={2000} defaultValue={j.summary} hint={t('care.summaryHelp')} />
                {status === 'started' && (gaps.items.length > 0 || gaps.spots.length > 0) && <p className="text-ink-soft">{t('care.left', { answers: gaps.items.length, photos: gaps.spots.length })}</p>}
                <div className="grid gap-2 sm:grid-cols-2">
                  <SubmitButton size="lg" variant="secondary" name="then" value="keep">{t('care.keep')}</SubmitButton>
                  {status === 'started' && <SubmitButton size="lg" name="then" value="send">{t('care.handIn')}</SubmitButton>}
                </div>
              </ActionForm>
            </>
          )}
          {status === 'submitted' && !office && <p className="rounded-lg bg-success-soft px-4 py-4 text-lg font-semibold text-success">{t('care.handedInHelp')}</p>}
          {status === 'submitted' && office && (
            <section className="card lit rounded-xl p-5"><h2 className="text-xl font-bold">{t('care.readTitle')}</h2><p className="mt-1 mb-4 text-ink-soft">{t('care.readHelp')}</p>
              <div className="grid gap-2 sm:grid-cols-2">
                <ActionForm action={sendCareReport} confirm={t('care.sendAsk')}>{hidden}<SubmitButton block size="lg">{t('care.send')}</SubmitButton></ActionForm>
                <FormSheet title={t('care.back')} trigger={<Button block size="lg" variant="secondary">{t('care.back')}</Button>} action={returnCareJob} submit={t('care.back')}>{hidden}<TextField label={t('care.backWhat')} name="note" required minLength={3} maxLength={500} rows={3} /></FormSheet>
              </div>
            </section>
          )}
          {(status === 'submitted' || status === 'sent') && <section className="card rounded-xl p-5"><h2 className="mb-4 text-xl font-bold">{t('care.report')}</h2>{report}</section>}
        </div>

        {office && (
          <div className="space-y-6">
            <section className="card rounded-xl p-5">
              <h2 className="text-xl font-bold">{t('care.money')}</h2>
              <p className="mt-1 text-ink-soft">{t('care.moneyHelp')}</p>
              {bill.data ? (
                <dl className="mt-3 divide-y divide-line border-y border-line">
                  <div className="flex flex-wrap justify-between gap-x-4 py-3"><dt className="text-lg font-semibold">{t('care.price')}</dt><dd className="tnum text-lg font-bold">{formatRupees(bill.data.price_paise)}</dd>
                    {bill.data.words && <dd className="mt-1 basis-full whitespace-pre-line text-ink-soft">{bill.data.words}</dd>}
                    {bill.data.accepted_at && <dd className="mt-1 basis-full text-success">{bill.data.accepted_by === 'client' ? t('care.yesOnPage', { date: showDate(localDate(new Date(bill.data.accepted_at), zone), t.lang) }) : t('care.yesTold', { how: bill.data.accepted_text })}</dd>}</div>
                  {costs.data!.map((c) => (
                    <div key={c.id} className="flex flex-wrap justify-between gap-x-4 py-3"><dt className="min-w-0 flex-1">{c.name}</dt><dd className={cn('tnum font-semibold', c.status === 'no' && 'text-ink-soft line-through')}>{formatRupees(c.amount_paise)}</dd>
                      <dd className="mt-1 flex basis-full flex-wrap items-center gap-2"><Chip tone={c.status === 'yes' ? 'success' : c.status === 'no' ? 'neutral' : 'warning'}>{t(`care.cost.${c.status as 'asked' | 'yes' | 'no'}`)}</Chip>
                        {c.path && <a href={`/app/care/file/bill/${c.id}`} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center font-medium text-accent-text underline underline-offset-4">{t('care.seeBill')}</a>}
                        {c.status !== 'yes' && <ActionForm action={removeCareCost}><input type="hidden" name="cost" value={c.id} /><SubmitButton size="sm" variant="quiet" aria-label={`${t('common.remove')}: ${c.name}`}>{t('common.remove')}</SubmitButton></ActionForm>}</dd></div>
                  ))}
                  {receipts.data!.map((r) => <div key={r.id} className="flex justify-between gap-4 py-3"><dt className="text-ink-soft">{t(`care.method.${r.method as 'upi'}`)} · {showDate(r.received_on, t.lang)}{r.note && ` · ${r.note}`}</dt><dd className="tnum font-semibold text-success">{r.amount_paise < 0 ? '+' : '−'} {formatRupees(Math.abs(r.amount_paise))}</dd></div>)}
                  {at >= 1 && <div className="flex justify-between gap-4 py-3 text-lg font-bold"><dt>{t(due < 0 ? 'care.giveBack' : 'care.due')}</dt><dd className="tnum">{formatRupees(Math.abs(due))}</dd></div>}
                </dl>
              ) : <p className="mt-3 font-medium">{t('care.noPrice')}</p>}
              <div className="mt-4 flex flex-wrap gap-2">
                {(at >= 1 || (status === 'cancelled' && (receipts.data!.length > 0 || due !== 0))) && (
                  <FormSheet title={t('care.received')} trigger={<Button size="sm">{t('care.received')}</Button>} action={addCareReceipt} submit={t('common.save')}>
                    {hidden}<Field label={t('care.amount')} name="amount" type="number" inputMode="decimal" min={1} step="any" required defaultValue={due > 0 ? due / 100 : undefined} />
                    <SelectField label={t('care.how')} name="method" defaultValue="upi">{METHODS.map((m) => <option key={m} value={m}>{t(`care.method.${m}`)}</option>)}</SelectField>
                    <Field label={t('care.when')} name="on" type="date" required max={today} defaultValue={today} />
                    <Field label={t('care.receiptNote')} name="note" maxLength={200} />
                    <CheckField name="correction" label={t('care.correction')} />
                  </FormSheet>
                )}
                {at >= 1 && (
                  <FormSheet title={t('care.addCost')} trigger={<Button size="sm" variant="secondary">{t('care.addCost')}</Button>} action={addCareCost} submit={t('common.save')}>
                    {hidden}<input type="hidden" name="property" value={j.property_id} /><p className="text-ink-soft">{t('care.costHelp')}</p>
                    <Field label={t('care.costName')} name="name" required minLength={2} maxLength={80} />
                    <Field label={t('care.amount')} name="amount" type="number" inputMode="decimal" min={1} step="any" required />
                    <FileField label={t('care.bill')} name="file" accept="application/pdf,image/*" hint={t('care.fileHelp')} />
                  </FormSheet>
                )}
                {status === 'quoted' && quote}
              </div>
            </section>
            <section className="card flex flex-wrap items-center gap-2 rounded-xl p-5">
              <Button asChild size="sm" variant="secondary"><Link href={`/app/care/${j.property_id}`}><MapPin />{t('care.toProperty')}</Link></Button>
              {status === 'assigned' && assign}
              {stop}
            </section>
          </div>
        )}
      </div>
    </>
  )
}
