import Link from 'next/link'
import { z } from 'zod'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { CheckField, Field, SelectField, TextField } from '@/components/forms/field'
import { FileField } from '@/components/forms/file-field'
import { FormSheet } from '@/components/forms/form-sheet'
import { offerPrice } from '@/components/public/trades'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { EmptyState, PageTitle, PermissionDenied } from '@/components/ui/states'
import { showDate } from '@/lib/domain/time'
import { MAX_WORK_PHOTOS, PRICE_UNITS, type PriceUnit } from '@/lib/domain/trades'
import { staffPage } from '@/lib/server/access'
import { getT, pageTitle } from '@/lib/server/lang'
import { getSite } from '@/lib/server/site'
import { timeZoneOf } from '@/lib/server/time'
import { localDate } from '@/lib/domain/time'
import { addWork, hideTrade, publishTrade, removeOffering, removeWork, renewTrade, saveOffering } from '@/lib/server/trades'
import { fileLink } from '@/lib/server/files'

export const generateMetadata = pageTitle('nav.services')

const quoteShape = z.object({ credits: z.number(), days: z.number(), exempt: z.boolean(), enough: z.boolean(), trades: z.array(z.object({ id: z.string(), live: z.boolean(), paidUntil: z.string().nullable() })) })

export default async function Services({ params }: { params: Promise<{ site: string }> }) {
  const t = await getT()
  const site = await getSite((await params).site)
  const staff = await staffPage(site, ['owner', 'manager'])
  if (!staff) return <PermissionDenied />
  const { db, membership } = staff
  const [mine, offers, works, quoted, zone] = await Promise.all([
    db.from('tenant_trades').select('trade_id, shown, trades(name_en, name_hi, sort_order)').eq('tenant_id', site.tenantId),
    db.from('offerings').select('id, trade_id, name, detail, price_paise, price_unit, is_active').eq('tenant_id', site.tenantId).order('created_at'),
    db.from('works').select('id, trade_id, title, place, done_year, photos').eq('tenant_id', site.tenantId).order('created_at', { ascending: false }).limit(200),
    db.rpc('trade_quote', { p_tenant: site.tenantId }), timeZoneOf(site.tenantId),
  ])
  const failed = mine.error ?? offers.error ?? works.error ?? quoted.error
  if (failed) throw new Error(failed.message)
  const quote = quoteShape.parse(quoted.data)
  const trades = mine.data!.toSorted((a, b) => (a.trades?.sort_order ?? 0) - (b.trades?.sort_order ?? 0))
  const covers = works.data!.map((w) => w.photos[0]!)
  const signed = covers.length > 0 ? (await db.storage.from('works').createSignedUrls(covers, 600)).data ?? [] : []
  const cover = new Map(signed.map((s) => [s.path, fileLink(s.signedUrl)]))
  const [now, soon] = [new Date(), 7 * 86_400_000]
  const day = (iso: string) => showDate(localDate(new Date(iso), zone), t.lang)
  const change = membership.role === 'owner' && <Button asChild variant="secondary"><Link href="/app/settings/business">{t('trades.change')}</Link></Button>
  if (trades.length === 0) return <><PageTitle title={t('nav.services')} help={t('trades.help')} /><EmptyState title={t('trades.none')} help={t('trades.noneHelp')} action={change} /></>

  const cost = quote.exempt || quote.credits === 0 ? t('trades.costNone', { days: quote.days }) : t('trades.cost', { n: quote.credits, days: quote.days })
  const offerFields = (trade: string, o?: NonNullable<typeof offers.data>[number]) => (
    <>
      <input type="hidden" name="trade" value={trade} />{o && <input type="hidden" name="id" value={o.id} />}
      <Field label={t('trades.offerName')} name="name" required minLength={2} maxLength={80} defaultValue={o?.name} />
      <TextField label={t('trades.offerDetail')} name="detail" maxLength={500} rows={3} defaultValue={o?.detail} hint={t('trades.offerDetailHelp')} />
      <div className="grid grid-cols-2 gap-3">
        <Field label={t('trades.price')} name="price" type="number" inputMode="decimal" min={1} step="any" defaultValue={o?.price_paise ? o.price_paise / 100 : undefined} />
        <SelectField label={t('trades.priceFor')} name="per" defaultValue={o?.price_unit ?? 'job'}>{PRICE_UNITS.map((u) => <option key={u} value={u}>{t(`trades.per.${u}`)}</option>)}</SelectField>
      </div>
      <p className="text-ink-soft">{t('trades.priceHelp')}</p>
      {o && <CheckField name="active" label={t('trades.offered')} defaultChecked={o.is_active} />}
    </>
  )
  return (
    <>
      <PageTitle title={t('nav.services')} help={t('trades.help')} action={change} />
      {trades.map((x) => {
        const [name, q] = [t.place(x.trades), quote.trades.find((k) => k.id === x.trade_id)]
        const own = offers.data!.filter((o) => o.trade_id === x.trade_id)
        const done = works.data!.filter((w) => w.trade_id === x.trade_id)
        const until = q?.paidUntil ?? null
        const ending = until !== null && Date.parse(until) - now.getTime() < soon
        const blocked = until === null && !quote.enough
        const trade = <input type="hidden" name="trade" value={x.trade_id} />
        return (
          <section key={x.trade_id} aria-label={name} className="mb-12">
            <div className="card rounded-xl p-5">
              <div className="flex flex-wrap items-center gap-2"><h2 className="mr-auto text-2xl leading-tight font-bold">{name}</h2><Chip tone={q?.live ? 'success' : 'warning'}>{t(q?.live ? 'trades.live' : 'trades.notLive')}</Chip></div>
              <p className="tnum mt-2 text-ink-soft">{until ? t('trades.paidUntil', { date: day(until) }) : cost}</p>
              {blocked && <p className="mt-2 rounded-md bg-warning-soft px-4 py-3 font-medium text-warning">{t('error.trade_no_credits')} {membership.role === 'owner' && <Link href="/app/settings/credits" className="underline underline-offset-4">{t('nav.credits')}</Link>}</p>}
              <div className="mt-4 flex flex-wrap gap-3 empty:hidden">
                {!q?.live && own.some((o) => o.is_active) && !blocked && <ActionForm action={publishTrade} confirm={until ? undefined : t('trades.publishAsk', { cost })}>{trade}<SubmitButton>{t('trades.publish')}</SubmitButton></ActionForm>}
                {ending && quote.enough && <ActionForm action={renewTrade} confirm={t('trades.renewAsk', { cost })}>{trade}<SubmitButton variant={q?.live ? 'primary' : 'secondary'}>{t('trades.renew')}</SubmitButton></ActionForm>}
                {q?.live && <ActionForm action={hideTrade} confirm={t('trades.hideAsk')}>{trade}<SubmitButton variant="secondary">{t('trades.hide')}</SubmitButton></ActionForm>}
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3"><h3 className="text-xl font-bold">{t('trades.offers')}</h3><FormSheet title={t('trades.addOffer')} trigger={<Button size="sm" variant="secondary" aria-label={`${t('trades.addOffer')}: ${name}`}>{t('trades.addOffer')}</Button>} action={saveOffering} submit={t('common.save')}>{offerFields(x.trade_id)}</FormSheet></div>
            {own.length === 0 ? <p className="mt-2 text-ink-soft">{t('trades.noOffers')}</p> : <ul className="mt-3 panel">
              {own.map((o) => (
                <li key={o.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3 leading-snug">
                  <span className="min-w-0 basis-full sm:flex-1"><span className="flex flex-wrap items-center gap-2 text-lg font-semibold">{o.name}{!o.is_active && <Chip>{t('trades.notOffered')}</Chip>}</span><span className="tnum block text-ink-soft">{offerPrice({ pricePaise: o.price_paise, per: o.price_unit as PriceUnit }, t)}</span></span>
                  <FormSheet title={o.name} trigger={<Button size="sm" variant="secondary" aria-label={`${t('common.edit')}: ${o.name}`}>{t('common.edit')}</Button>} action={saveOffering} submit={t('common.save')}>{offerFields(x.trade_id, o)}</FormSheet>
                  <ActionForm action={removeOffering} confirm={t('trades.removeAsk', { name: o.name })}><input type="hidden" name="id" value={o.id} /><SubmitButton size="sm" variant="quiet" aria-label={`${t('common.remove')}: ${o.name}`}>{t('common.remove')}</SubmitButton></ActionForm>
                </li>
              ))}
            </ul>}

            <div className="mt-8 flex flex-wrap items-center justify-between gap-3"><h3 className="text-xl font-bold">{t('pages.works')}</h3>
              <FormSheet title={t('trades.addWork')} trigger={<Button size="sm" variant="secondary" aria-label={`${t('trades.addWork')}: ${name}`}>{t('trades.addWork')}</Button>} action={addWork} submit={t('common.save')}>
                {trade}
                <Field label={t('trades.workTitle')} name="title" required minLength={2} maxLength={80} hint={t('trades.workTitleHelp')} />
                <div className="grid grid-cols-[2fr_1fr] gap-3"><Field label={t('trades.workPlace')} name="place" maxLength={80} /><Field label={t('trades.workYear')} name="year" type="number" inputMode="numeric" min={1950} max={now.getFullYear()} /></div>
                <TextField label={t('trades.workDetail')} name="detail" maxLength={1000} rows={3} />
                <FileField label={t('trades.photos')} name="photos" accept="image/*" multiple hint={t('trades.photosHelp', { n: MAX_WORK_PHOTOS })} />
                <CheckField name="own" required label={t('trades.own')} />
              </FormSheet>
            </div>
            {done.length === 0 ? <p className="mt-2 text-ink-soft">{t('trades.noWorks')}</p> : <ul className="mt-3 panel">
              {done.map((w) => (
                <li key={w.id} className="flex items-center gap-4 py-3 leading-snug">
                  <img src={cover.get(w.photos[0]!) ?? ''} alt="" className="size-16 shrink-0 rounded-md bg-sunken object-cover" />
                  <span className="min-w-0 flex-1"><span className="block text-lg font-semibold">{w.title}</span><span className="tnum block text-ink-soft">{[w.place, w.done_year, t('trades.nPhotos', { n: w.photos.length })].filter(Boolean).join(' · ')}</span></span>
                  <ActionForm action={removeWork} confirm={t('trades.removeAsk', { name: w.title })}><input type="hidden" name="id" value={w.id} /><SubmitButton size="sm" variant="secondary" aria-label={`${t('common.remove')}: ${w.title}`}>{t('common.remove')}</SubmitButton></ActionForm>
                </li>
              ))}
            </ul>}
          </section>
        )
      })}
    </>
  )
}
