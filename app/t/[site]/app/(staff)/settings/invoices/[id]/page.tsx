import { notFound } from 'next/navigation'
import { z } from 'zod'
import { PrintButton } from '@/components/billing/print-button'
import { PermissionDenied } from '@/components/ui/states'
import { billRupees } from '@/lib/domain/credit-total'
import { showDate } from '@/lib/domain/time'
import { staffPage } from '@/lib/server/access'
import { getT, pageTitle } from '@/lib/server/lang'
import { getSite } from '@/lib/server/site'

export const generateMetadata = pageTitle('nav.invoices')

const party = z.object({ name: z.string(), address: z.string(), state: z.string().optional(), stateCode: z.string().optional(), gstin: z.string().nullish() })

/** The bill as it was made. Every value comes from the stored invoice, so a later change of address or price never alters it. */
export default async function Invoice({ params }: { params: Promise<{ site: string; id: string }> }) {
  const t = await getT()
  const { site: segment, id } = await params
  const site = await getSite(segment)
  const staff = await staffPage(site, ['owner'])
  if (!staff) return <PermissionDenied />
  if (!z.uuid().safeParse(id).success) notFound()
  const { data: i, error } = await staff.db.from('invoices').select('*').eq('tenant_id', site.tenantId).eq('id', id).maybeSingle()
  if (error) throw new Error(error.message)
  if (!i) notFound()
  const [seller, buyer] = [party.parse(i.seller), party.parse(i.buyer)]
  // A seller without a GST number makes a plain bill: no tax, and it is not called a tax invoice.
  const gst = !!seller.gstin
  const rate = (share: number) => `${i.gst_bps / 100 / share}%`
  const taxes: [string, number][] = !gst ? [] : i.igst_paise > 0 || (i.cgst_paise === 0 && seller.stateCode !== buyer.stateCode) ? [[`IGST ${rate(1)}`, i.igst_paise]] : [[`CGST ${rate(2)}`, i.cgst_paise], [`SGST ${rate(2)}`, i.sgst_paise]]
  const who = (title: string, p: z.infer<typeof party>) => (
    <div><h2 className="text-base font-medium text-ink-soft">{title}</h2><p className="font-bold">{p.name}</p><p className="whitespace-pre-line">{p.address}</p>{p.state && p.stateCode && <p>{t('invoice.state', { state: p.state, code: p.stateCode })}</p>}{p.gstin && <p>GSTIN: {p.gstin}</p>}</div>
  )
  return (
    <>
      <div className="mb-5 print:hidden"><PrintButton /></div>
      <article className="card p-5 sm:p-8 print:border-0 print:p-0 print:shadow-none">
        <h1 className="text-3xl font-extrabold">{t(gst ? 'invoice.title' : 'invoice.plain')}</h1>
        <dl className="tnum mt-3 mb-6 flex flex-wrap gap-x-10 gap-y-2"><div><dt className="text-base text-ink-soft">{t('invoice.number')}</dt><dd className="font-bold">{i.number}</dd></div><div><dt className="text-base text-ink-soft">{t('invoice.date')}</dt><dd className="font-bold">{showDate(i.issued_on, 'en')}</dd></div>
          {gst && <div><dt className="text-base text-ink-soft">{t('invoice.supply')}</dt><dd className="font-bold">{buyer.state} ({buyer.stateCode})</dd></div>}</dl>
        <div className="grid gap-6 leading-snug sm:grid-cols-2">{who(t('invoice.from'), seller)}{who(t('invoice.to'), buyer)}</div>
        <dl className="tnum mt-8 divide-y divide-line border-y border-line">
          <div className="flex items-baseline justify-between gap-4 py-3"><dt><span className="block font-semibold">{t('invoice.item')}</span><span className="block text-ink-soft">{i.sac && `SAC ${i.sac} · `}{i.credits} × {billRupees(i.unit_price_paise)}</span></dt><dd>{billRupees(i.taxable_paise)}</dd></div>
          {taxes.map(([name, paise]) => <div key={name} className="flex justify-between gap-4 py-3"><dt>{name}</dt><dd>{billRupees(paise)}</dd></div>)}
          <div className="flex justify-between gap-4 py-3 text-xl font-bold"><dt>{t('invoice.total')}</dt><dd>{billRupees(i.total_paise)}</dd></div>
        </dl>
        <p className="mt-4 text-base text-ink-soft">{t(gst ? 'invoice.reverse' : 'invoice.noGst')}</p>
        <p className="mt-1 text-base text-ink-soft">{t('invoice.made')}</p>
      </article>
    </>
  )
}
