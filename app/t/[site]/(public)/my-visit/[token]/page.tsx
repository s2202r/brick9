import type { Metadata } from 'next'
import { MessageCircle, Phone } from 'lucide-react'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { FormSheet } from '@/components/forms/form-sheet'
import { SlotPicker } from '@/components/public/slot-picker'
import { PlotOutline } from '@/components/plot/plot-outline'
import { Button } from '@/components/ui/button'
import { Toaster } from '@/components/ui/toast'
import { formatPriceShort } from '@/lib/domain/money'
import { showDate } from '@/lib/domain/time'
import { bpsToPercent, showTime } from '@/lib/domain/visits'
import { myVisit } from '@/lib/server/booking'
import { cancelMyVisit, moveMyVisit } from '@/lib/server/booking-actions'
import { getT } from '@/lib/server/lang'
import { openSlots, siteInfo } from '@/lib/server/public'
import { getSite } from '@/lib/server/site'
import { whatsappLink } from '@/lib/server/website'

/** The address is the buyer's key, so it is kept out of search and out of other sites' logs. */
export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getT())('buyer.title'), robots: { index: false, follow: false }, referrer: 'no-referrer' })

export default async function MyVisit({ params }: { params: Promise<{ site: string; token: string }> }) {
  const t = await getT()
  const { site: segment, token } = await params
  const site = await getSite(segment)
  const [v, info] = await Promise.all([myVisit(site.tenantId, token), siteInfo(site.tenantId)])
  const words = { lakh: t('unit.lakh'), crore: t('unit.crore') }
  const contact = (
    <div className="mt-4 flex flex-wrap gap-3">
      {site.contactPhone && <Button asChild variant="secondary" className="flex-1"><a href={`tel:${site.contactPhone}`}><Phone />{t('home.call')}</a></Button>}
      {info.whatsapp && <Button asChild variant="secondary" className="flex-1"><a href={whatsappLink(info.whatsapp)} rel="noreferrer"><MessageCircle />WhatsApp</a></Button>}
    </div>
  )
  if (!v) return <div className="mx-auto max-w-md px-4 pt-8"><h1 className="text-[2.125rem] leading-[1.1] font-extrabold">{t('buyer.title')}</h1><p className="mt-2 text-ink-soft">{t('buyer.invalid')}</p>{contact}</div>

  const over = ['cancelled', 'no_show', 'completed'].includes(v.status)
  const waiting = v.status === 'requested' || v.status === 'awaiting_buyer'
  const slots = v.mayChange ? (await openSlots(site.tenantId)).slots : []
  return (
    <div className="rise mx-auto max-w-md px-4 pt-8">
      <h1 className="text-[2.125rem] leading-[1.1] font-extrabold">{t(v.status === 'cancelled' ? 'book.cancelled' : over ? 'buyer.ended' : waiting ? 'book.waiting' : 'buyer.done')}</h1>
      {!over && (
        <div className="survey mt-5 rounded-xl bg-accent p-5 text-on-accent shadow-soft">
          <p className="tnum wide text-3xl leading-tight font-extrabold">{showDate(v.date, t.lang)}</p>
          <p className="tnum mt-1 text-xl font-semibold">{showTime(v.from)} – {showTime(v.to)}</p>
          <p className="mt-1">{t(`book.${v.mode}`)}</p>
        </div>
      )}
      {!over && <p className="mt-4 text-lg">{v.agent ? t('book.agent', { agent: v.agent }) : t('book.agentSoon', { tenant: site.name })}</p>}
      <ul className="mt-4 panel">
        {v.plots.map((p) => <li key={p.id} className="flex items-center gap-4 py-3"><PlotOutline state={over ? 'empty' : 'selected'} label={p.size < 10_000 ? String(Math.round(p.size)) : undefined} /><span className="tnum leading-snug"><span className="block font-bold">{formatPriceShort(p.pricePaise, words)}</span><span className="block text-ink-soft">{p.code.toUpperCase()} · {p.size.toLocaleString('en-IN')} {p.unit}, {p.area}</span></span></li>)}
      </ul>
      {!over && <p className="mt-3 text-base text-ink-soft">{t('buyer.line.brokerage', { percent: bpsToPercent(v.buyerBps), tenant: site.name })}</p>}
      {!over && <p className="mt-3 rounded-lg bg-sunken px-4 py-3 font-medium">{t('book.keepLink')}</p>}
      {contact}
      {v.mayChange && (
        <div className="mt-3 grid gap-3">
          {slots.some((s) => !s.full) && <FormSheet title={t('book.change')} trigger={<Button variant="secondary" block>{t('book.change')}</Button>} action={moveMyVisit} submit={t('book.changeSave')}><input type="hidden" name="token" value={token} /><SlotPicker slots={slots} /></FormSheet>}
          <ActionForm action={cancelMyVisit} confirm={t('book.cancelAsk')}><input type="hidden" name="token" value={token} /><SubmitButton variant="danger" block>{t('book.cancel')}</SubmitButton></ActionForm>
        </div>
      )}
      <p className="mt-6 text-ink-soft">{t('buyer.advice')}</p>
      <Toaster />
    </div>
  )
}
