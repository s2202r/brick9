'use client'
import { CalendarCheck } from 'lucide-react'
import Link from 'next/link'
import { useSyncExternalStore } from 'react'
import { useT } from '@/lib/i18n/client'

const KEY = 'my-visit'
type Kept = { token: string; date: string }

function read(): string {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Kept | null
    return kept && /^[\w-]{20,100}$/.test(kept.token) && kept.date >= new Date(Date.now() - 86_400_000).toISOString().slice(0, 10) ? kept.token : ''
  } catch { return '' }
}
export const keepVisit = (kept: Kept) => { try { localStorage.setItem(KEY, JSON.stringify(kept)) } catch { /* the link on the page still works */ } }

/** Leads back to a visit booked on this phone, until its day has passed. */
export function MyVisitLink() {
  const t = useT()
  const token = useSyncExternalStore((l) => { window.addEventListener('storage', l); return () => window.removeEventListener('storage', l) }, read, () => '')
  if (!token) return null
  return <Link href={`/my-visit/${token}`} prefetch={false} className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 px-1 font-semibold text-accent-text"><CalendarCheck className="size-5" aria-hidden /><span className="max-sm:sr-only">{t('book.mine')}</span></Link>
}
