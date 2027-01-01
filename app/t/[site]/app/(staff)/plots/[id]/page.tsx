import { ExternalLink } from 'lucide-react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'
import { z } from 'zod'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { CheckField, Field, SelectField } from '@/components/forms/field'
import { FileField } from '@/components/forms/file-field'
import { FormSheet } from '@/components/forms/form-sheet'
import { PointField } from '@/components/forms/point-field'
import { Hologram } from '@/components/art/hologram'
import { PlotOutline } from '@/components/plot/plot-outline'
import { PlotProgress } from '@/components/plot/plot-progress'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { PageTitle, PermissionDenied } from '@/components/ui/states'
import { formatArea, round } from '@/lib/domain/area'
import { formatRupees } from '@/lib/domain/money'
import { localDate, showDate } from '@/lib/domain/time'
import { fromRow, kindText, priceText, statusKey, traits } from '@/lib/domain/property'
import { LAND_USES, papersFor } from '@/lib/domain/types'
import { MAX_VIDEOS, videoPage, type Video } from '@/lib/domain/video'
import { getT, pageTitle } from '@/lib/server/lang'
import { staffPage } from '@/lib/server/access'
import { addPlotPhotos, addPlotVideo, publishPlot, recordCheck, skipPaper, removePlotPhoto, removePlotVideo, renewListing, savePlotLegal, savePlotLocation, savePlotSeller, setPlotStatus } from '@/lib/server/plots'
import { getSite } from '@/lib/server/site'
import { timeZoneOf } from '@/lib/server/time'
import { cn } from '@/lib/utils'
import { fileLink } from '@/lib/server/files'

export const generateMetadata = pageTitle('plots.one')

const quoteShape = z.object({ paidUntil: z.string().nullable(), otherLand: z.boolean(), exempt: z.boolean(), enough: z.boolean(), days: z.number(), renewable: z.boolean().nullable() })
const feet = (m: number) => round(m / 0.3048, 1)

async function Step({ done, title, detail, children }: { done: boolean; title: string; detail: ReactNode; children?: ReactNode }) {
  const t = await getT()
  return (
    <li className="flex items-center gap-4 py-3">
      <PlotOutline state={done ? 'done' : 'empty'} className="size-10" />
      <div className="min-w-0 flex-1 leading-snug">
        <p className="font-semibold">{title}<span className="sr-only">: {t(done ? 'plots.stepDone' : 'plots.stepLeft')}</span></p>
        <p className="text-ink-soft">{detail}</p>
      </div>
      {children}
    </li>
  )
}

export default async function Plot({ params }: { params: Promise<{ site: string; id: string }> }) {
  const t = await getT()
  const edit = (title: string) => <Button variant="secondary" size="sm" aria-label={`${t('common.edit')}: ${title}`}>{t('common.edit')}</Button>
  const { site: segment, id } = await params
  const site = await getSite(segment)
  const staff = await staffPage(site)
  if (!staff) return <PermissionDenied />
  if (!z.uuid().safeParse(id).success) notFound()
  const { db, membership } = staff
  const [{ data: p, error }, { data: media, error: mediaError }, { data: videos, error: videoError }] = await Promise.all([
    db.from('plots').select('*, land_units(name_en, name_hi), locations(name_en, name_hi, parent:parent_id(name_en, name_hi))').eq('tenant_id', site.tenantId).eq('id', id).maybeSingle(),
    db.from('plot_media').select('id, path, alt').eq('tenant_id', site.tenantId).eq('plot_id', id).eq('kind', 'photo').order('sort_order'),
    db.from('plot_videos').select('id, kind, code').eq('tenant_id', site.tenantId).eq('plot_id', id).order('created_at'),
  ])
  const unread = error ?? mediaError ?? videoError
  if (unread) throw new Error(unread.message)
  if (!p) notFound()
  const { data: signed } = media!.length > 0 ? await db.storage.from('plot-media').createSignedUrls(media!.map((m) => m.path), 600) : { data: [] }
  const photos = media!.flatMap((m) => { const url = signed?.find((s) => s.path === m.path)?.signedUrl; return url ? [{ id: m.id, url: fileLink(url) }] : [] })

  const kinds = papersFor(p.property_type, p.for_rent)
  const is = traits(p.property_type)
  const row = fromRow(p)
  const size = `${p.size_entered.toLocaleString('en-IN')} ${t.place(p.land_units)}`
  const place = `${t.place(p.locations)}, ${t.place(p.locations!.parent)}`
  const plot = <input type="hidden" name="plot" value={p.id} />
  const staffView = membership.role !== 'agent'
  // An agent gets their own draft ready; the owner or a manager checks the papers and publishes it.
  const preparing = !staffView && p.status === 'draft' && p.created_by === staff.userId

  const [{ data: author }, { data: parent }, units] = await Promise.all([
    p.created_by && staffView ? db.from('memberships').select('display_name, role').eq('tenant_id', site.tenantId).eq('user_id', p.created_by).maybeSingle() : { data: null },
    p.project_id ? db.from('plots').select('id, name').eq('tenant_id', site.tenantId).eq('id', p.project_id).maybeSingle() : { data: null },
    is.project ? db.from('plots').select('id, code, property_type, for_rent, name, bedrooms, price_paise, status').eq('tenant_id', site.tenantId).eq('project_id', id).order('created_at', { ascending: false }).limit(200) : { data: [], error: null },
  ])
  if (units.error) throw new Error(units.error.message)
  const [exact, seller, checks, missing, zone, price] = staffView ? await Promise.all([
    db.from('plot_locations').select('lat, lng').eq('tenant_id', site.tenantId).eq('plot_id', id).maybeSingle(),
    db.from('plot_private').select('seller_name, seller_phone, seller_agreement_signed').eq('tenant_id', site.tenantId).eq('plot_id', id).maybeSingle(),
    db.from('plot_checks').select('kind, reference, checked_on, document_path, not_needed').eq('tenant_id', site.tenantId).eq('plot_id', id),
    db.rpc('plot_missing', { p_tenant: site.tenantId, p_plot: id }),
    timeZoneOf(site.tenantId),
    db.rpc('publish_quote', { p_tenant: site.tenantId, p_plot: id }),
  ]) : preparing ? [await db.from('plot_locations').select('lat, lng').eq('tenant_id', site.tenantId).eq('plot_id', id).maybeSingle(), null, null, await db.rpc('plot_missing', { p_tenant: site.tenantId, p_plot: id }), null, null] : [null, null, null, null, null, null]
  const failed = exact?.error ?? seller?.error ?? checks?.error ?? missing?.error ?? price?.error
  if (failed) throw new Error(failed.message)
  const quote = price && quoteShape.parse(price.data)
  const paidUntil = quote?.paidUntil && showDate(localDate(new Date(quote.paidUntil), zone!), t.lang)
  // Publishing now costs nothing when the time already paid for is still running and it is the same land.
  const costs = quote && (!quote.paidUntil || quote.otherLand)
  const today = zone && localDate(new Date(), zone)
  const left = missing?.data ?? []
  const legalDone = !left.some((m) => ['land_use', 'municipal', 'rera'].includes(m))
  const ready = [true, legalDone, ...(staffView ? [...kinds.map((k) => !left.includes(k)), !!seller?.data?.seller_name] : []), photos.length > 0, !!exact?.data].filter(Boolean).length
  const noCredits = membership.role === 'owner'
    ? <><p className="mb-3 font-medium">{t('error.no_credits')}</p><Button asChild block size="lg"><Link href="/app/settings/credits">{t('credits.buy')}</Link></Button></>
    : <p className="font-medium">{t('plots.askOwner')}</p>
  const total = staffView ? 5 + kinds.length : 4
  const editable = p.status !== 'sold' && p.status !== 'archived'

  return (
    <>
      <PageTitle
        title={p.name ?? priceText(row, t)}
        help={<span className="flex flex-wrap items-center gap-2">{p.code.toUpperCase()} · {p.name ? priceText(row, t) : kindText(row, t)} · {size} · {place}{p.for_rent && <Chip tone="accent">{t('offer.rent')}</Chip>}<Chip tone={p.status === 'published' ? 'success' : 'neutral'}>{t(statusKey(p))}</Chip></span>}
      />
      {photos.length > 0 ? (
        <ul className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4" aria-label={t('plots.photos')} tabIndex={0}>
          {/* Signed links change every time, so the image optimiser could never reuse them. */}
          
          {photos.map((m, i) => <li key={m.id} className={cn('shrink-0 snap-center', photos.length > 1 ? 'w-[85%] lg:w-96' : 'w-full')}><img src={m.url} alt={t('plots.photoAlt', { n: i + 1, code: p.code.toUpperCase() })} className="aspect-[4/3] w-full rounded-lg object-cover" /></li>)}
        </ul>
      ) : (
        <Hologram type={p.property_type} code={p.code} frontM={p.front_m} depthM={p.depth_m} roadM={p.road_width_m} sqm={p.size_sqm} labels={p.front_m && p.depth_m ? { front: t('unit.ft', { n: feet(p.front_m) }), depth: t('unit.ft', { n: feet(p.depth_m) }), road: p.road_width_m && t('plot.road', { n: feet(p.road_width_m) }) } : null} alt={t('plots.preview')} className="aspect-[4/3] w-full rounded-xl shadow-soft lg:aspect-[2/1]" />
      )}

      <dl className="tnum card my-5 grid grid-cols-2 gap-x-4 gap-y-4 p-5 sm:grid-cols-3">
        {([
          [t(p.for_rent ? 'spec.rent' : 'plots.price'), p.price_paise === null ? t('price.ask') : is.project ? priceText(row, t) : formatRupees(p.price_paise)],
          p.deposit_paise !== null && [t('spec.deposit'), formatRupees(p.deposit_paise)], p.maintenance_paise !== null && [t('spec.maintenance'), formatRupees(p.maintenance_paise)], p.min_months && [t('spec.minStay'), t('spec.months', { n: p.min_months })],
          p.stage && [t('spec.stage'), t(`stage.${p.stage}`)],
          p.unit_types.length > 0 && [t('spec.types'), p.unit_types.map((x) => t(`type.${x}`)).join(', ')],
          p.bedrooms && [t('spec.bedrooms'), p.bedrooms], p.bathrooms && [t('spec.bathrooms'), p.bathrooms],
          p.floor_no !== null && [t('spec.floor'), p.floors ? t('spec.floorOf', { n: p.floor_no, total: p.floors }) : p.floor_no],
          p.furnishing && [t('spec.furnishing'), t(`furnish.${p.furnishing as 'semi'}`)],
          p.launch_on && [t('spec.launch'), showDate(p.launch_on, t.lang)], p.possession_on && [t(p.for_rent ? 'spec.freeFrom' : 'spec.possession'), showDate(p.possession_on, t.lang)],
          parent && [t('spec.project'), <Link key="p" href={`/app/plots/${parent.id}`} className="text-accent-text underline underline-offset-4">{parent.name}</Link>],
          author && [t('plots.addedBy'), author.display_name],
          [t(is.project ? 'spec.projectLand' : is.carpet ? 'spec.carpet' : is.built ? 'spec.land' : 'plot.fact.size'), <>{size}<span className="block text-base font-normal text-ink-soft">{formatArea(p.size_sqm, { sqmFactor: 1, nameEn: t('unit.sqm') })}</span></>],
          p.road_width_m && [t('plot.fact.road'), t('unit.ft', { n: feet(p.road_width_m) })],
          p.front_m && p.depth_m && [t('plot.fact.dimensions'), `${feet(p.front_m)} × ${t('unit.ft', { n: feet(p.depth_m) })}`],
          p.facing && [t('plot.fact.facing'), t(`facing.${p.facing}`)],
          p.land_use && [t('plots.landUse'), t(`use.${p.land_use}`)],
        ] as (false | null | 0 | '' | [string, ReactNode])[]).filter((x) => !!x).map(([k, v]) => <div key={k}><dt className="text-base text-ink-soft">{k}</dt><dd className="text-lg leading-snug font-semibold">{v}</dd></div>)}
      </dl>
      {p.description && <p className="mb-5 max-w-[60ch] whitespace-pre-line">{p.description}</p>}

      {(p.status === 'published' || p.status === 'paused') && <Button asChild variant={staffView ? 'secondary' : 'primary'} block><Link href={`/app/leads/new?plot=${p.id}`}>{t('plots.addLead')}</Link></Button>}

      {is.project && (
        <section className="mb-5">
          <h2 className="text-xl font-bold">{t('project.units')}</h2>
          {units.data!.length > 0 && <ul className="panel mt-3">{units.data!.map((u) => <li key={u.id}><Link href={`/app/plots/${u.id}`} className="flex min-h-14 items-center justify-between gap-3 py-2"><span className="tnum leading-snug"><span className="block font-semibold">{kindText(fromRow(u), t)}, {priceText(fromRow(u), t)}</span><span className="block text-ink-soft">{u.code.toUpperCase()}</span></span><Chip tone={u.status === 'published' ? 'success' : 'neutral'}>{t(statusKey(u))}</Chip></Link></li>)}</ul>}
          {p.status !== 'archived' && <Button asChild variant="secondary" block className="mt-3"><Link href={`/app/plots/new?project=${p.id}`}>{t('plots.addUnit')}</Link></Button>}
        </section>
      )}

      {(staffView || preparing) && (
        <section className="mt-6">
          <div className="flex items-center gap-4">
            <PlotProgress done={ready} total={total} label={t('plots.ready', { done: ready, total })} />
            <div><h2 className="text-xl font-bold">{t('plots.setup')}</h2><p className="tnum text-ink-soft" aria-hidden>{t('plots.ready', { done: ready, total })}</p></div>
          </div>
          <ul className="mt-3 panel">
            <Step done title={t('plots.facts')} detail={`${size} · ${place}`}>
              {editable && <Button asChild variant="secondary" size="sm"><Link href={`/app/plots/${p.id}/edit`} aria-label={`${t('common.edit')}: ${t('plots.facts')}`}>{t('common.edit')}</Link></Button>}
            </Step>
            <Step done={legalDone} title={t('plots.legal')} detail={left.filter((m) => ['land_use', 'municipal', 'rera'].includes(m)).map((m) => t(`missing.${m as 'rera'}`)).join(', ') || t('plots.stepDone')}>
              {editable && (
                <FormSheet title={t('plots.legal')} trigger={edit(t('plots.legal'))} action={savePlotLegal} submit={t('common.save')}>
                  {plot}
                  <SelectField label={t('plots.landUse')} name="land_use" defaultValue={p.land_use ?? ''}>
                    <option value="">{t('common.choose')}</option>
                    {LAND_USES.map((u) => <option key={u} value={u}>{t(`use.${u}`)}</option>)}
                  </SelectField>
                  {!p.for_rent && <><SelectField label={t('plots.municipal')} name="municipal" defaultValue={p.inside_municipal === null ? '' : p.inside_municipal ? 'inside' : 'outside'}>
                    <option value="">{t('common.choose')}</option>
                    <option value="inside">{t('plots.municipal.inside')}</option>
                    <option value="outside">{t('plots.municipal.outside')}</option>
                  </SelectField>
                  <Field label={t('plots.rera')} name="rera" maxLength={100} defaultValue={p.rera_project_number ?? ''} />
                  <Field label={t('plots.noRera')} name="no_rera" maxLength={300} defaultValue={p.rera_not_needed_reason ?? ''} hint={t('plots.noReraHelp')} /></>}
                </FormSheet>
              )}
            </Step>
            {staffView && kinds.map((kind) => {
              const check = checks!.data!.find((c) => c.kind === kind)
              return (
                <Step key={kind} done={!left.includes(kind)} title={t(`paper.${kind}`)} detail={check?.not_needed ? t('plots.paperSkipped') : check
                  ? <>{t('rules.checkedOn', { date: showDate(check.checked_on, t.lang) })}{check.reference && ` · ${check.reference}`}{' · '}{check.document_path
                    ? <a className="font-medium text-accent-text underline" href={`/app/plots/${p.id}/papers/${kind}`} target="_blank" rel="noreferrer">{t('plots.openPaper')}</a> : t('plots.noDocument')}</>
                  : t(membership.role === 'owner' ? 'plots.notChecked' : 'plots.ownerChecks')}>
                  {editable && membership.role === 'owner' && <div className="flex shrink-0 flex-col items-end gap-1">
                    <FormSheet title={t(`paper.${kind}`)} trigger={edit(t(`paper.${kind}`))} action={recordCheck} submit={t('plots.saveCheck')}>
                      {plot}<input type="hidden" name="kind" value={kind} />
                      <p className="text-ink-soft">{t(`paper.${kind}.help`)}</p>
                      <FileField label={t('plots.document')} name="document" accept="application/pdf,image/*" hint={t(check?.document_path ? 'plots.documentKeep' : 'plots.documentHelp')} />
                      <Field label={t('plots.reference')} name="reference" maxLength={200} defaultValue={check?.reference} />
                      <Field label={t('plots.checkedOn')} name="checked_on" type="date" required max={today!} defaultValue={check?.checked_on ?? today!} />
                    </FormSheet>
                  {left.includes(kind) && (
                    <ActionForm action={skipPaper} confirm={t('plots.skipPaperAsk', { tenant: site.name })}>
                      {plot}<input type="hidden" name="kind" value={kind} />
                      <SubmitButton size="sm" variant="quiet" aria-label={`${t('plots.skipPaper')}: ${t(`paper.${kind}`)}`}>{t('plots.skipPaper')}</SubmitButton>
                    </ActionForm>
                  )}
                  </div>}
                </Step>
              )
            })}
            <Step done={photos.length > 0} title={t('plots.photos')} detail={photos.length > 0 ? t('plots.photoCount', { n: photos.length }) : t('plots.photosHelp')}>
              {editable && (
                <FormSheet title={t('plots.photos')} trigger={edit(t('plots.photos'))} action={addPlotPhotos} submit={t('plots.addPhotos')}>
                  {plot}
                  <FileField label={t('plots.choosePhotos')} name="photos" accept="image/*" multiple hint={t('plots.photoPrivacy')} />
                </FormSheet>
              )}
            </Step>
            <Step done={!!exact!.data} title={t('plots.exact')} detail={t(exact!.data ? 'plots.exactSaved' : 'plots.exactHelp')}>
              {editable && (
                <FormSheet title={t('plots.exact')} trigger={edit(t('plots.exact'))} action={savePlotLocation} submit={t('common.save')}>
                  {plot}
                  <p className="text-ink-soft">{t('plots.exactPrivate')}</p>
                  <PointField value={exact!.data ? `${exact!.data.lat}, ${exact!.data.lng}` : ''} />
                </FormSheet>
              )}
            </Step>
            {staffView && <Step done={!!seller!.data?.seller_name} title={t('plots.seller')} detail={seller!.data?.seller_name ? `${seller!.data.seller_name} · ${t(seller!.data.seller_agreement_signed ? 'plots.signed' : 'plots.notSigned')}` : t('plots.sellerHelp')}>
              {editable && (
                <FormSheet title={t('plots.seller')} trigger={edit(t('plots.seller'))} action={savePlotSeller} submit={t('common.save')}>
                  {plot}
                  <p className="text-ink-soft">{t('plots.sellerPrivate')}</p>
                  <Field label={t('team.name')} name="name" maxLength={120} autoComplete="off" defaultValue={seller!.data?.seller_name ?? ''} />
                  <Field label={t('login.phone')} name="phone" type="tel" inputMode="tel" autoComplete="off" defaultValue={seller!.data?.seller_phone ?? ''} />
                  <CheckField name="signed" defaultChecked={seller!.data?.seller_agreement_signed} label={t('plots.agreement')} />
                </FormSheet>
              )}
            </Step>}
          </ul>

          {photos.length > 0 && editable && (
            <details className="mt-3">
              <summary className="min-h-11 cursor-pointer py-2 font-medium text-accent-text">{t('plots.removePhotos')}</summary>
              <ul className="grid grid-cols-3 gap-3">
                {photos.map((m, i) => (
                  <li key={m.id}>
                    
                    <img src={m.url} alt="" className="aspect-square w-full rounded-md object-cover" />
                    <ActionForm action={removePlotPhoto} confirm={t('plots.removePhotoConfirm')}>
                      {plot}<input type="hidden" name="photo" value={m.id} />
                      <SubmitButton variant="quiet" size="sm" block aria-label={`${t('common.remove')}: ${i + 1}`}>{t('common.remove')}</SubmitButton>
                    </ActionForm>
                  </li>
                ))}
              </ul>
            </details>
          )}

          <div className="card mt-6 p-5">
            <div className="flex items-start justify-between gap-4">
              <div><h2 className="text-xl font-bold">{t('plots.videos')}</h2><p className="text-ink-soft">{videos!.length > 0 ? t('plots.videoCount', { n: videos!.length, max: MAX_VIDEOS }) : t('plots.videosHelp')}</p></div>
              {editable && videos!.length < MAX_VIDEOS && (
                <FormSheet title={t('plots.addVideo')} trigger={<Button variant="secondary" size="sm" className="shrink-0">{t('plots.addVideo')}</Button>} action={addPlotVideo} submit={t('common.save')}>
                  {plot}
                  <Field label={t('plots.videoLink')} name="link" type="text" inputMode="url" autoComplete="off" autoCapitalize="off" spellCheck={false} required maxLength={2000} hint={t('plots.videoLinkHelp')} />
                  <p className="rounded-md bg-warning-soft px-4 py-3 text-warning">{t('plots.videoPrivacy')}</p>
                </FormSheet>
              )}
            </div>
            {videos!.length > 0 && (
              <ul className="mt-3 divide-y divide-line">
                {videos!.map((v, i) => {
                  const name = `${i + 1}. ${t(`plot.video.${v.kind as Video['kind']}`)}`
                  return (
                    <li key={v.id} className="flex items-center justify-between gap-3 py-1">
                      <a href={videoPage(v as Video)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 font-medium text-accent-text underline underline-offset-4">{name}<ExternalLink className="size-4 shrink-0" aria-hidden /></a>
                      {editable && <ActionForm action={removePlotVideo} confirm={t('plots.removeVideoConfirm')}>{plot}<input type="hidden" name="video" value={v.id} /><SubmitButton variant="quiet" size="sm" aria-label={`${t('common.remove')}: ${name}`}>{t('common.remove')}</SubmitButton></ActionForm>}
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          {preparing && <p className="mt-6 rounded-md bg-accent-soft px-4 py-3 font-medium text-accent-text">{t('plots.agentDraft')}</p>}
          {staffView && <div className="mt-6 space-y-3">
            {(p.status === 'draft' || p.status === 'paused') && (left.length === 0 ? (
              <div className="space-y-3">
                {quote!.otherLand && <p className="rounded-md bg-warning-soft px-4 py-3 font-medium text-warning">{t('plots.otherLand')}</p>}
                <p className="text-ink-soft">{!costs ? t('plots.paidUntil', { date: paidUntil! }) : quote!.exempt ? t('plots.noCharge', { days: quote!.days }) : t('plots.oneCredit', { days: quote!.days })}</p>
                {costs && !quote!.enough ? noCredits : (
                  <ActionForm action={publishPlot} confirm={quote!.otherLand ? t('plots.otherLandAsk') : undefined}>{plot}{quote!.otherLand && <input type="hidden" name="other_land" value="yes" />}<SubmitButton block size="lg">{t(quote!.otherLand ? 'plots.publishOther' : 'plots.publish')}</SubmitButton></ActionForm>
                )}
              </div>
            ) : (
              <p className="rounded-md bg-warning-soft px-4 py-3 font-medium text-warning">{t('plots.blocked', { list: left.map((m) => t(`missing.${m as 'rera'}`)).join(', ') })}</p>
            ))}
            {p.status === 'published' && paidUntil && (
              <div className={cn('rounded-lg p-4', quote!.renewable ? 'bg-warning-soft text-warning' : 'bg-sunken')}>
                <p className="font-semibold">{t('plots.liveUntil', { date: paidUntil })}</p>
                {quote!.renewable && <div className="mt-3">{quote!.enough ? <ActionForm action={renewListing}>{plot}<SubmitButton block>{t(quote!.exempt ? 'plots.renewFree' : 'plots.renew', { days: quote!.days })}</SubmitButton></ActionForm> : noCredits}</div>}
              </div>
            )}
            {p.status === 'published' && <ActionForm action={setPlotStatus}>{plot}<input type="hidden" name="status" value="paused" /><SubmitButton block variant="secondary">{t('plots.pause')}</SubmitButton></ActionForm>}
            {(p.status === 'paused' || p.status === 'archived') && <ActionForm action={setPlotStatus} confirm={t('plots.toDraftConfirm')}>{plot}<input type="hidden" name="status" value="draft" /><SubmitButton block variant="secondary">{t('plots.toDraft')}</SubmitButton></ActionForm>}
            {(p.status === 'paused' || p.status === 'draft') && <ActionForm action={setPlotStatus} confirm={t('plots.archiveConfirm')}>{plot}<input type="hidden" name="status" value="archived" /><SubmitButton block variant="quiet">{t('plots.archive')}</SubmitButton></ActionForm>}
          </div>}
        </section>
      )}
    </>
  )
}
