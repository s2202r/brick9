import { platformName } from '@/lib/server/env'
import { getT, pageTitle } from '@/lib/server/lang'
import { platformTerms } from '@/lib/server/public'

export const generateMetadata = pageTitle('market.terms')

/** Plain statements of what the platform really does. A lawyer still has to read them before real businesses sign up. */
export default async function Terms() {
  const [t, p] = [await getT(), await platformTerms()]
  const values = { platform: platformName(), days: p.days, contact: [p.seller?.phone, p.seller?.email].filter(Boolean).join(', ') || platformName() }
  return (
    <div className="mx-auto max-w-2xl px-4 pt-10">
      <h1 className="text-[2.125rem] leading-[1.1] font-extrabold lg:text-5xl">{t('market.terms')}</h1>
      <div className="mt-6 space-y-4 text-lg">{(['1', '2', '3', '4', '5', '6', '7', '8'] as const).map((n) => <p key={n}>{t(`terms2.${n}`, values)}</p>)}</div>
    </div>
  )
}
