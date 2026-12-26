import type { applicableRules } from '@/lib/domain/rules'
import { showDate } from '@/lib/domain/time'
import type { Translate } from '@/lib/i18n'
import type { PublicRule } from '@/lib/server/public'

type Result = ReturnType<typeof applicableRules>
const wording = (r: PublicRule, t: Translate) => (t.lang === 'hi-Latn' ? r.wording : t.lang === 'hi' || t.lang === 'mr' ? r.wordingHi || r.wording : r.wordingEn || r.wording)

/** Only rules somebody has checked, with the date and the source. Otherwise a plain "ask us". */
export function RuleNotes({ result, state, t }: { result: Result; state: string; t: Translate }) {
  if (result.status !== 'rules') {
    return <><p className="mt-1 font-semibold">{t(result.status === 'ask_us' ? 'plot.rules.askUs' : 'plot.rules.none')}</p><p className="mt-1 max-w-[60ch] text-ink-soft">{t('plot.rules.advice', { state })}</p></>
  }
  return (
    <>
      <ul className="mt-2 space-y-3">
        {(result.rules as (PublicRule & { exceeds: boolean })[]).map((r) => (
          <li key={r.id} className="max-w-[62ch] rounded-lg bg-warning-soft px-4 py-3 text-warning">
            <p className="font-semibold">{wording(r, t)}</p>
            {r.exceeds && <p className="mt-1 font-semibold">{t('plot.rules.exceeds')}</p>}
            <p className="mt-1 text-base">{t('rules.checkedOn', { date: showDate(r.lastChecked!, t.lang) })}{r.sourceUrl?.startsWith('https://') && <> · <a className="underline" href={r.sourceUrl} rel="noreferrer nofollow">{t('plot.rules.source')}</a></>}</p>
          </li>
        ))}
      </ul>
      <p className="mt-2 max-w-[60ch] text-ink-soft">{t('plot.rules.lawyer')}</p>
    </>
  )
}
