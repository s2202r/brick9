'use client'
import { LogOut } from 'lucide-react'
import { useState, type ComponentProps } from 'react'
import { Button } from '@/components/ui/button'
import { queued, wipePhone } from '@/lib/client/phone-store'
import { useT } from '@/lib/i18n/client'
import { isNetworkError } from '@/lib/domain/offline'
import { logout } from '@/lib/server/login'

/** Logging out also clears what this phone keeps, and stops its notifications. */
export function LogoutButton({ home, variant = 'secondary', ...look }: { /** On the public website: stay there afterwards. */ home?: boolean } & Pick<ComponentProps<typeof Button>, 'variant' | 'size' | 'block' | 'className'>) {
  const t = useT()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const go = async () => {
    const waiting = queued().length
    if (waiting > 0 && !window.confirm(t('away.logoutWarn', { n: waiting }))) return
    setBusy(true)
    wipePhone()
    try {
      const reg = await navigator.serviceWorker?.getRegistration('/app')
      const push = await reg?.pushManager?.getSubscription()
      await push?.unsubscribe()
      await logout(push?.endpoint, home)
    } catch (error) {
      setBusy(false)
      if (!isNetworkError(error)) throw error
      setMessage(t('offline.notSaved'))
    } finally {
      // Again, for anything that was fetched in between.
      wipePhone()
    }
  }
  return <><Button variant={variant} {...look} aria-disabled={busy} onClick={() => void go()}>{home && <LogOut aria-hidden />}{t('profile.logout')}</Button><p role="alert" className="mt-2 font-medium text-danger empty:hidden">{message}</p></>
}
