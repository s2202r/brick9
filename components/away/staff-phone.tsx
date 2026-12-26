'use client'
import { usePathname } from 'next/navigation'
import { useEffect, useRef } from 'react'
import { belongsTo, saveAway, wipeCount, wipePhone } from '@/lib/client/phone-store'
import type { AwayData } from '@/lib/domain/offline'
import { savePush } from '@/lib/server/notify-actions'

const EVERY_MS = 120_000

/** Keeps this phone's copy of the day fresh, and tells the service worker when its saved page is in the wrong language. */
export function StaffPhone({ member, lang }: { member: string; lang: string }) {
  const path = usePathname()
  const last = useRef(0)
  useEffect(() => {
    belongsTo(member)
    const load = async () => {
      if (!navigator.onLine || Date.now() - last.current < 5000) return
      last.current = Date.now()
      const before = wipeCount()
      try {
        const r = await fetch('/app/offline-data')
        if (r.status === 401) wipePhone()
        else if (r.ok) {
          const data = (await r.json()) as AwayData
          if (before === wipeCount()) saveAway(data)
        }
      } catch { /* No network: the older copy stays. */ }
    }
    void load()
    const timer = setInterval(load, EVERY_MS)
    window.addEventListener('online', load)
    return () => { clearInterval(timer); window.removeEventListener('online', load) }
  }, [member, path, lang])

  useEffect(() => {
    if (!('serviceWorker' in navigator) || process.env.NODE_ENV !== 'production') return
    void navigator.serviceWorker.ready.then(async (reg) => {
      reg.active?.postMessage('refresh')
      // A phone may change its push address on its own, and the words follow the chosen language.
      const sub = 'PushManager' in window && Notification.permission === 'granted' ? await reg.pushManager.getSubscription() : null
      if (sub) await savePush(JSON.parse(JSON.stringify(sub)))
    }).catch(() => {})
  }, [member, lang])
  return null
}
