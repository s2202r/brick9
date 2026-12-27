'use client'
import { useEffect, useSyncExternalStore } from 'react'
import { Button } from '@/components/ui/button'
import { useT } from '@/lib/i18n/client'

type Prompt = Event & { prompt: () => Promise<unknown> }
let waiting: Prompt | null = null
const listeners = new Set<() => void>()
const tell = () => listeners.forEach((l) => l())
if (typeof window !== 'undefined') {
  waiting = (window as { installOffer?: Prompt }).installOffer ?? null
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

/** ready: one tap installs it. steps: this browser has to be shown how. */
export function useInstall(): 'installed' | 'ready' | 'steps' {
  const prompt = useSyncExternalStore(subscribe, () => waiting, () => null)
  const done = useSyncExternalStore(subscribe, installed, () => false)
  return done ? 'installed' : prompt ? 'ready' : 'steps'
}

export function InstallButton({ small }: { small?: boolean }) {
  const t = useT()
  const prompt = useSyncExternalStore(subscribe, () => waiting, () => null)
  const done = useSyncExternalStore(subscribe, installed, () => false)
  if (done) return <p role="status" className="font-medium text-success">{t('install.done')}</p>
  return prompt && <Button size={small ? 'sm' : 'lg'} block={!small} onClick={() => { void prompt.prompt(); waiting = null; tell() }}>{t('install.now')}</Button>
}
