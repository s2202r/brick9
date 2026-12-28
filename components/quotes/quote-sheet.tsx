import { bpsToPercent } from '@/lib/domain/visits'
import { billRupees } from '@/lib/domain/credit-total'
import type { QuoteLine, QuoteStage } from '@/lib/domain/quotes'
import type { Translate } from '@/lib/i18n'

type Props = { t: Translate; items: QuoteLine[]; stages: QuoteStage[]; terms: string; gstBps: number; subtotal: number; gst: number; total: number }

/** The quotation itself, the same for the office and for the customer, on a screen and on paper. */
export const QuoteSheet = ({ t, items, stages, terms, gstBps, subtotal, gst, total }: Props) => (
  <>
    <ul className="divide-y divide-line border-y border-line">
      {items.map((x, i) => (
        <li key={i} className="flex items-baseline justify-between gap-4 py-3 leading-snug">
          <div className="min-w-0"><p className="font-semibold wrap-anywhere">{x.name}</p>{x.detail && <p className="whitespace-pre-line text-ink-soft wrap-anywhere">{x.detail}</p>}<p className="tnum mt-0.5 text-ink-soft">{x.qty.toLocaleString('en-IN', { maximumFractionDigits: 2 })} × {billRupees(x.ratePaise)} {t(`trades.per.${x.per}`)}</p></div>
          <p className="tnum shrink-0 font-semibold">{billRupees(x.amountPaise)}</p>
        </li>
      ))}
    </ul>
    <dl className="tnum divide-y divide-line border-b border-line">
      {gst > 0 && <><div className="flex justify-between gap-4 py-3"><dt>{t('quotes.subtotal')}</dt><dd>{billRupees(subtotal)}</dd></div><div className="flex justify-between gap-4 py-3"><dt>GST {bpsToPercent(gstBps)}%</dt><dd>{billRupees(gst)}</dd></div></>}
      <div className="flex justify-between gap-4 py-3 text-xl font-bold"><dt>{t('invoice.total')}</dt><dd>{billRupees(total)}</dd></div>
    </dl>
    {stages.length > 0 && <section className="mt-6"><h2 className="text-lg font-bold">{t('quotes.stages')}</h2><ol className="mt-1 divide-y divide-line">{stages.map((s, i) => <li key={i} className="tnum flex justify-between gap-4 py-2.5 leading-snug"><span className="wrap-anywhere">{i + 1}. {s.name} <span className="text-ink-soft">({bpsToPercent(s.bps)}%)</span></span><span className="shrink-0 font-semibold">{billRupees(s.amountPaise)}</span></li>)}</ol></section>}
    {terms && <section className="mt-6"><h2 className="text-lg font-bold">{t('quotes.terms')}</h2><p className="mt-1 whitespace-pre-line wrap-anywhere">{terms}</p></section>}
  </>
)
