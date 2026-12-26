'use client'
import Link from 'next/link'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { Button } from '@/components/ui/button'
import { useT } from '@/lib/i18n/client'

type Prompt = Event & { prompt: () => Promise<unknown> }
let waiting: Prompt | null = null
const listeners = new Set<() => void>()
const tell = () => listeners.forEach((l) => l())
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); waiting = e as Prompt; tell() })
  window.addEventListener('appinstalled', () => { waiting = null; tell() })
}
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }
const installed = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

/** Registers the service worker, which keeps the app's own files, opens the saved day offline and shows notifications. */
export function AppShell() {
  useEffect(() => { if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') navigator.serviceWorker.register('/sw.js', { scope: '/app' }).catch(() => {}) }, [])
  return null
}

export function InstallButton() {
  const t = useT()
  const prompt = useSyncExternalStore(subscribe, () => waiting, () => null)
  const done = useSyncExternalStore(subscribe, installed, () => false)
  if (done) return <p role="status" className="font-medium text-success">{t('install.done')}</p>
  return prompt && <Button size="lg" block onClick={() => { void prompt.prompt(); waiting = null; tell() }}>{t('install.now')}</Button>
}

const KEY = 'install-card'

/** Offered from the second day the app is opened, and never again once closed. */
export function InstallCard() {
  const t = useT()
  const [show, setShow] = useState(false)
  useEffect(() => {
    if (installed()) return
    const today = new Date().toDateString()
    const first = localStorage.getItem(KEY)
    if (!first) localStorage.setItem(KEY, today)
    // Read after mount: the server cannot know what this phone has stored.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    else if (first !== today && first !== 'closed') setShow(true)
  }, [])
  if (!show) return null
  return (
    <aside className="mb-6 rounded-lg bg-accent-soft p-4">
      <p className="font-semibold">{t('install.card')}</p>
      <div className="mt-3 flex gap-2">
        <Button asChild size="sm"><Link href="/app/install">{t('install.now')}</Link></Button>
        <Button size="sm" variant="quiet" onClick={() => { localStorage.setItem(KEY, 'closed'); setShow(false) }}>{t('install.later')}</Button>
      </div>
    </aside>
  )
}
