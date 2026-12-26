'use client'
import { WifiOff } from 'lucide-react'
import { useSyncExternalStore } from 'react'
import { useT } from '@/lib/i18n/client'

const subscribe = (notify: () => void) => {
  window.addEventListener('online', notify)
  window.addEventListener('offline', notify)
  return () => { window.removeEventListener('online', notify); window.removeEventListener('offline', notify) }
}

export function OfflineBanner() {
  const t = useT()
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => true)
  if (online) return null
  return (
    <p role="status" className="sticky top-0 z-30 flex items-center justify-center gap-2 bg-warning-soft px-4 py-2 text-base font-medium text-warning">
      <WifiOff className="size-5" />{t('offline.banner')}
    </p>
  )
}
