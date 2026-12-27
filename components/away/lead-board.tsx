'use client'
import { ArrowRightLeft } from 'lucide-react'
import Link from 'next/link'
import { useState, useTransition } from 'react'
import { Avatar } from '@/components/ui/avatar'
import { Chip } from '@/components/ui/chip'
import { Sheet } from '@/components/ui/sheet'
import { toast } from '@/components/ui/toast'
import { STAGES, type Stage } from '@/lib/domain/leads'
import { useT } from '@/lib/i18n/client'
import { moveLead } from '@/lib/server/leads'
import { cn } from '@/lib/utils'

export type BoardLead = { id: string; name: string; stage: Stage; line: string; unassigned: boolean; followUp: string | null; late: boolean }

/** Every stage side by side. A card moves by its button, or by dragging it with a mouse. "Won" comes only from a deal, so nothing moves in or out of it here. */
export function LeadBoard({ leads }: { leads: BoardLead[] }) {
  const t = useT()
  const [over, setOver] = useState<Stage | null>(null)
  const [asked, setAsked] = useState<BoardLead | null>(null)
  const [error, setError] = useState('')
  const [busy, start] = useTransition()
  const move = (id: string, to: Stage) => {
    setOver(null)
    setAsked(null)
    if (to === 'won' || leads.find((l) => l.id === id)?.stage === to) return
    start(async () => {
      const answer = await moveLead(id, to).catch(() => null)
      setError(answer?.ok ? '' : answer?.message ?? t('error.unexpected'))
      if (answer?.ok) toast(t('common.saved'))
    })
  }
  return (
    <>
      {error && <p role="alert" className="mb-3 rounded-md bg-danger-soft px-4 py-3 font-medium text-danger">{error}</p>}
      <div role="region" aria-label={t('leads.board')} aria-busy={busy} tabIndex={0} className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-4 lg:-mx-10 lg:px-10">
        {STAGES.map((stage) => {
          const group = leads.filter((l) => l.stage === stage)
          return (
            <section key={stage} aria-label={t(`stage.${stage}`)} onDragOver={(e) => { if (stage !== 'won') { e.preventDefault(); setOver(stage) } }} onDragLeave={() => setOver(null)}
              onDrop={(e) => { e.preventDefault(); move(e.dataTransfer.getData('text/plain'), stage) }}
              className={cn('w-[17rem] shrink-0 snap-start rounded-xl border-2 bg-sunken p-2.5 transition-colors duration-150', over === stage ? 'border-accent' : 'border-transparent')}>
              <h2 className="tnum px-1.5 pt-1 pb-2.5 text-lg font-bold">{t(`stage.${stage}`)} <span className="font-medium text-ink-soft">{group.length}</span></h2>
              <ul className="min-h-24 space-y-2">
                {group.map((l) => (
                  <li key={l.id} draggable={stage !== 'won'} onDragStart={(e) => e.dataTransfer.setData('text/plain', l.id)} className="rounded-lg border border-line bg-surface p-3 shadow-soft">
                    <Link href={`/app/leads/${l.id}`} draggable={false} className="flex min-h-11 items-center gap-3">
                      <Avatar name={l.name} />
                      <span className="min-w-0 flex-1 leading-snug"><span className="block truncate font-semibold">{l.name}</span><span className="tnum block text-base wrap-anywhere text-ink-soft">{l.line}</span></span>
                    </Link>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      {l.unassigned && <Chip tone="warning">{t('leads.unassigned')}</Chip>}
                      {l.followUp && <Chip tone={l.late ? 'danger' : 'neutral'}>{l.followUp}</Chip>}
                      {stage !== 'won' && <button type="button" disabled={busy} onClick={() => setAsked(l)} aria-label={`${t('leads.move')}: ${l.name}`} className="press ml-auto inline-flex min-h-11 items-center gap-1.5 rounded-md px-2 font-semibold text-accent-text disabled:opacity-60"><ArrowRightLeft className="size-4" aria-hidden />{t('leads.move')}</button>}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )
        })}
      </div>
      <Sheet title={asked ? `${t('leads.move')}: ${asked.name}` : t('leads.move')} open={asked !== null} onOpenChange={(o) => { if (!o) setAsked(null) }}>
        <ul className="space-y-2 pb-2">
          {STAGES.filter((s) => s !== 'won' && s !== asked?.stage).map((s) => <li key={s}><button type="button" onClick={() => asked && move(asked.id, s)} className="press flex min-h-14 w-full items-center rounded-lg bg-surface px-4 text-left text-lg font-semibold">{t(`stage.${s}`)}</button></li>)}
        </ul>
        <p className="pb-3 text-ink-soft">{t('leads.wonHelp')}</p>
      </Sheet>
    </>
  )
}
