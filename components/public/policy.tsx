import Link from 'next/link'
import { cn } from '@/lib/utils'
import { showDate } from '@/lib/domain/time'
import { POLICIES, POLICY_DATE, policyPath, policyText, type PolicyName, type Whose } from '@/lib/domain/policies'
import type { MessageKey } from '@/lib/i18n'
import { getT } from '@/lib/server/lang'

/** Short versions that exist in all six languages, for readers whose language has no full text. */
const SHORT: Partial<Record<`${Whose}.${PolicyName}`, MessageKey[]>> = {
  'site.privacy': ['privacy.1', 'privacy.2', 'privacy.3', 'privacy.4', 'privacy.5', 'privacy.video', 'privacy.6'],
  'site.terms': ['terms.1', 'terms.2', 'terms.3', 'terms.4', 'terms.5'],
  'platform.terms': ['terms2.1', 'terms2.2', 'terms2.3', 'terms2.4', 'terms2.5', 'terms2.6', 'terms2.7', 'terms2.8'],
}

/** One policy, with the way to the others. The texts say what the software really does. A lawyer still has to read them before real use. */
export async function PolicyPage({ whose, name, us, platform, contact, days, children }: { whose: Whose; name: PolicyName; us: string; platform: string; contact: string; days?: number; children?: React.ReactNode }) {
  const t = await getT()
  const policy = policyText(whose, name, t.lang, { us, platform, contact, days: days ?? '' })
  const short = policy.lang === t.lang ? undefined : SHORT[`${whose}.${name}`]
  return (
    <div className="mx-auto grid max-w-7xl grid-cols-1 gap-x-16 gap-y-8 px-4 pt-8 lg:grid-cols-[17rem_1fr] lg:px-8 lg:pt-14">
      <nav aria-label={t('policy.all')} className="lg:sticky lg:top-28 lg:self-start">
        <ul className="strip flex gap-2 overflow-x-auto max-lg:-mx-4 max-lg:px-4 max-lg:pb-1 lg:flex-col">
          {POLICIES[whose].map((p) => (
            <li key={p} className="shrink-0">
              <Link href={policyPath(p)} aria-current={p === name ? 'page' : undefined} className={cn('press flex min-h-11 items-center rounded-lg px-4 font-medium', p === name ? 'bg-accent text-on-accent' : 'text-ink max-lg:border max-lg:border-line max-lg:bg-surface lg:hover:bg-sunken')}>{t(`policy.${p}`)}</Link>
            </li>
          ))}
        </ul>
      </nav>
      <article className="max-w-3xl min-w-0">
        <h1 className="text-[2.125rem] leading-[1.1] font-extrabold lg:text-5xl">{t(`policy.${name}`)}</h1>
        <p className="mt-3 text-ink-soft">{t('policy.since', { date: showDate(POLICY_DATE, t.lang) })}</p>
        {short && <div className="mt-6 space-y-4 text-lg">{short.map((key) => <p key={key}>{t(key, { tenant: us, platform, contact, days: days ?? '' })}</p>)}</div>}
        {policy.lang !== t.lang && <p className="card mt-6 p-4">{t('policy.inEnglish')}</p>}
        <div lang={policy.lang}>
          <p className="mt-6 text-xl leading-relaxed">{policy.intro}</p>
          {children}
          {policy.sections.map(([heading, ...rest], i) => (
            <section key={heading} className="mt-9 border-t border-line pt-6">
              <h2 className="flex gap-3 text-xl leading-snug font-bold"><span className="tnum text-accent-text">{i + 1}</span>{heading}</h2>
              <div className="mt-2 space-y-2 text-lg leading-relaxed text-ink-soft">{rest.map((p) => <p key={p}>{p}</p>)}</div>
            </section>
          ))}
        </div>
      </article>
    </div>
  )
}
