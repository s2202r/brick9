'use client'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

const EVERY_MS = 20_000

/** Brings new bookings and leads in without a tap: every 20 seconds while the screen is being looked at, and at once on coming back to it. */
export function LiveRefresh() {
  const router = useRouter()
  useEffect(() => {
    let last = Date.now()
    const now = () => { last = Date.now(); router.refresh() }
    const timer = setInterval(() => { if (document.visibilityState === 'visible') now() }, EVERY_MS)
    const back = () => { if (document.visibilityState === 'visible' && Date.now() - last > 3000) now() }
    document.addEventListener('visibilitychange', back)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', back) }
  }, [router])
  return null
}
