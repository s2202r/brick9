'use client'
import { CloudOff, Loader2 } from 'lucide-react'
import { useRouter, usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { toast } from '@/components/ui/toast'
import { queued, settleLead, useOnline, useQueued } from '@/lib/client/phone-store'
import { useT } from '@/lib/i18n/client'
import { registerQueued } from '@/lib/server/leads'

/** Leads typed without a network. They go out by themselves once there is one; registering the same buyer twice is harmless. */
export function QueuedLeads() {
  const t = useT()
  const router = useRouter()
  const path = usePathname()
  const leads = useQueued()
  const online = useOnline()
  const [sending, setSending] = useState(false)
  const waiting = leads.some((l) => !l.problem)

  useEffect(() => {
    if (!online || !waiting) return
    let off = false
    const send = async () => {
      setSending(true)
      let done = 0
      try {
        for (const lead of queued().filter((l) => !l.problem)) {
          if (off) return
          const r = await registerQueued({ name: lead.name, phone: lead.phone, interest: lead.interest, source: lead.source, note: lead.note })
          if (r.ok) done++
          settleLead(lead.id, r.ok ? undefined : r.message)
        }
      } catch { /* Still no network. The next try is a tap or the next "online" away. */ } finally {
        setSending(false)
        if (done > 0) { toast(t('away.registered', { n: done })); if (path !== '/app/offline') router.refresh() }
      }
    }
    // One tab at a time.
    const run = () => (navigator.locks ? navigator.locks.request('away-leads', { ifAvailable: true }, (lock) => (lock ? send() : undefined)) : send())
    void run()
    const again = setInterval(run, 30_000)
    return () => { off = true; clearInterval(again) }
  }, [online, waiting, t, router, path])

  if (leads.length === 0) return null
  return (
    <section aria-label={t('away.waiting')} className="mb-6 rounded-lg border border-warning/40 bg-warning-soft p-4 text-ink">
      <h2 className="flex items-center gap-2 text-lg font-bold text-warning">{sending ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <CloudOff className="size-5" aria-hidden />}{t('away.waiting')}</h2>
      <p className="text-ink">{t(online ? 'away.waitingOnline' : 'away.waitingHelp')}</p>
      <ul className="mt-2 divide-y divide-warning/25">
        {leads.map((l) => (
          <li key={l.id} className="flex items-center justify-between gap-3 py-2.5 leading-snug">
            <span className="min-w-0"><span className="block font-semibold">{l.name} <span className="tnum font-normal">{l.phone}</span></span><span className={l.problem ? 'block font-medium text-danger' : 'block'}>{l.problem ?? l.place}</span></span>
            {l.problem && <Button size="sm" variant="secondary" aria-label={`${t('away.remove')}: ${l.name}`} onClick={() => settleLead(l.id)}>{t('away.remove')}</Button>}
          </li>
        ))}
      </ul>
    </section>
  )
}
