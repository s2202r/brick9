import { billRupees } from '@/lib/domain/credit-total'
import { formatRupees } from '@/lib/domain/money'
import { getT } from '@/lib/server/lang'
import { platformTerms } from '@/lib/server/public'

/** The price as the platform has set it. Until then it says so instead of naming a number. */
export async function PriceCard() {
  const [t, p] = [await getT(), await platformTerms()]
  const whole = (paise: number) => (paise % 100 === 0 ? formatRupees(paise) : billRupees(paise))
  return (
    <div className="card rounded-xl p-6 shadow-lift sm:p-8">
      {p.freeCredits > 0 && <p className="inline-block rounded-full bg-success-soft px-3 py-1 text-lg font-bold text-success">{t('market.free', { n: p.freeCredits })}</p>}
      {p.pricePaise ? (
        <p className="mt-4"><span className="tnum wide text-6xl leading-none font-extrabold">{whole(p.pricePaise)}</span><span className="mt-2 block text-lg font-semibold">{t('market.perListing', { days: p.days })}</span>{!!p.gstBps && <span className="tnum block text-ink-soft">{t('market.plusGst', { rate: p.gstBps / 100 })}</span>}</p>
      ) : <p className="mt-4 text-2xl leading-snug font-bold">{t('market.priceSoon')}</p>}
      <ul className="mt-6 divide-y divide-line border-t border-line text-lg">
        {(['market.price1', 'market.price2', 'market.price3', 'market.price4'] as const).map((key) => <li key={key} className="py-3">{t(key, { days: p.days })}</li>)}
        <li className="py-3">{t('market.tradeCredits', { n: p.trade, days: p.days })}</li>
        <li className="py-3">{t('market.careCredits', p.care)}</li>
      </ul>
    </div>
  )
}
