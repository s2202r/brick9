import { CircleAlert, CircleCheck, CircleHelp, MapPin } from 'lucide-react'
import { ITEMS, itemsOf, SPOTS, verdict, type CareAnswer, type CareKind, type CareType, type Spot } from '@/lib/domain/care'
import { showDateTime } from '@/lib/domain/time'
import type { Translate } from '@/lib/i18n'
import { cn } from '@/lib/utils'

export type ReportPhoto = { id: string; spot: string; at: string; url: string; before?: { url: string; at: string } }
type Props = { t: Translate; zone: string; tenant: string; kind: CareKind; type: CareType; by: string | null; arrived: string | null; distance: number | null; placeReason: string | null; summary: string; answers: { item: string; answer: string; note: string }[]; photos: ReportPhoto[] }

const LOOK: Record<CareAnswer, { Icon: typeof CircleCheck; text: string; box: string }> = {
  ok: { Icon: CircleCheck, text: 'text-success', box: 'bg-success-soft text-success' }, problem: { Icon: CircleAlert, text: 'text-danger', box: 'bg-danger-soft text-danger' }, unknown: { Icon: CircleHelp, text: 'text-warning', box: 'bg-warning-soft text-warning' },
}

/** What was seen on one day. The same page for the land owner and for the dealer, who reads it before it goes out. */
export function CareReport({ t, zone, tenant, kind, type, by, arrived, distance, placeReason, summary, answers, photos }: Props) {
  const said = verdict(answers)
  const { Icon, box } = LOOK[said]
  const bad = answers.filter((a) => a.answer === 'problem').length
  const place = placeReason ? t('care.placeReason', { reason: placeReason }) : distance === null ? t('care.placeFirst') : t('care.placeSeen', { n: distance })
  const shown = photos.toSorted((a, b) => SPOTS.indexOf(a.spot as Spot) - SPOTS.indexOf(b.spot as Spot))
  return (
    <div className="space-y-5">
      {itemsOf(kind, type).length > 0 && <p className={cn('flex items-center gap-3 rounded-lg px-4 py-4 text-xl leading-snug font-bold', box)}><Icon className="size-8 shrink-0" aria-hidden />{said === 'problem' ? t('care.verdict.problem', { n: bad }) : t(`care.verdict.${said}`)}</p>}
      <div className="leading-snug">
        <p className="tnum font-semibold">{[by && t('care.by', { name: by }), arrived && showDateTime(arrived, zone, t.lang)].filter(Boolean).join(' · ')}</p>
        <p className="tnum mt-1 flex items-start gap-2 text-ink-soft"><MapPin className="mt-0.5 size-5 shrink-0" aria-hidden />{place}</p>
      </div>
      {summary && <p className="rounded-md bg-sunken px-4 py-3 text-lg whitespace-pre-line wrap-anywhere">{summary}</p>}
      {answers.length > 0 && (
        <ul className="divide-y divide-line border-y border-line">
          {ITEMS.flatMap((item) => answers.filter((a) => a.item === item).map((a) => {
            const { Icon: Mark, text } = LOOK[a.answer as CareAnswer]
            return (
              <li key={item} className="flex gap-3 py-3 leading-snug">
                <Mark className={cn('mt-0.5 size-6 shrink-0', text)} aria-hidden />
                <div className="min-w-0"><p className="text-ink-soft">{t(`care.item.${item}`)}</p><p className="font-semibold">{a.answer === 'ok' ? t(`care.ok.${item}`) : t(`care.answer.${a.answer as CareAnswer}`)}</p>{a.note && <p className="mt-1 whitespace-pre-line wrap-anywhere">{a.note}</p>}</div>
              </li>
            )
          }))}
        </ul>
      )}
      {shown.length > 0 && (
        <ul className="grid gap-4 sm:grid-cols-2">
          {shown.map((p) => (
            <li key={p.id} className="break-inside-avoid">
              <p className="mb-1.5 font-semibold">{t(`care.spot.${p.spot as Spot}`)}</p>
              <div className={cn('grid gap-2', p.before && 'grid-cols-2')}>
                {[p.before && { ...p.before, label: t('care.lastTime') }, { url: p.url, at: p.at, label: p.before ? t('care.thisTime') : '' }].filter((x) => !!x).map((x) => (
                   
                  <figure key={x.at + x.url}><a href={x.url} target="_blank" rel="noreferrer"><img src={x.url} alt={[t(`care.spot.${p.spot as Spot}`), x.label].filter(Boolean).join(', ')} loading="lazy" className="aspect-4/3 w-full rounded-md bg-sunken object-cover" /></a><figcaption className="tnum mt-1 text-base text-ink-soft">{[x.label, showDateTime(x.at, zone, t.lang)].filter(Boolean).join(' · ')}</figcaption></figure>
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="text-base text-ink-soft">{t('care.limits', { tenant })}</p>
    </div>
  )
}

/** Lays each picture beside the one from the same place in the report before. */
export function besideLast<P extends { spot: string; at: string; url: string }>(now: P[], last: P[]): (P & { before?: { url: string; at: string } })[] {
  const used = new Set<string>()
  return now.map((p) => {
    const old = p.spot === 'problem' || used.has(p.spot) ? undefined : last.find((x) => x.spot === p.spot)
    used.add(p.spot)
    return old ? { ...p, before: { url: old.url, at: old.at } } : p
  })
}
