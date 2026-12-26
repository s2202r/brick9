'use client'
import { BellRing } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { useT } from '@/lib/i18n/client'
import { dropPush, savePush } from '@/lib/server/notify-actions'

type State = 'loading' | 'unsupported' | 'install' | 'blocked' | 'off' | 'on'

async function look(): Promise<State> {
  const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
  // iPhones allow notifications only for apps on the home screen.
  if (!supported) return /iPhone|iPad/.test(navigator.userAgent) ? 'install' : 'unsupported'
  if (Notification.permission === 'denied') return 'blocked'
  const reg = await navigator.serviceWorker.getRegistration('/app')
  return reg && Notification.permission === 'granted' && (await reg.pushManager.getSubscription()) ? 'on' : 'off'
}

async function turnOn(publicKey: string): Promise<State> {
  // The question appears only after a tap, and only here.
  if ((await Notification.requestPermission()) !== 'granted') return look()
  const reg = await navigator.serviceWorker.ready
  const key = Uint8Array.from(atob(publicKey.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))
  const old = await reg.pushManager.getSubscription()
  // An older key belongs to a server that no longer sends.
  if (old && new Uint8Array(old.options.applicationServerKey ?? new ArrayBuffer(0)).join() !== key.join()) await old.unsubscribe()
  const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })
  if (await savePush(JSON.parse(JSON.stringify(sub)))) return 'on'
  await sub.unsubscribe()
  throw new Error('not saved')
}

function usePush(publicKey: string) {
  const t = useT()
  const [state, setState] = useState<State>('loading')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { void look().then(setState) }, [])
  const run = (job: () => Promise<State>) => async () => {
    setBusy(true)
    setMessage('')
    try { setState(await job()) } catch { setMessage(t('notify.failed')) }
    setBusy(false)
  }
  return {
    state, message, busy,
    on: run(() => turnOn(publicKey)),
    off: run(async () => {
      const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription()
      if (sub) { await dropPush(sub.endpoint); await sub.unsubscribe() }
      return 'off'
    }),
  }
}

export function PushSwitch({ publicKey }: { publicKey: string }) {
  const t = useT()
  const push = usePush(publicKey)
  if (push.state === 'loading') return <p role="status" className="text-ink-soft">{t('common.loading')}</p>
  return (
    <div className="space-y-4">
      <p role="status" className="text-lg font-semibold">{t(`notify.is.${push.state}`)}</p>
      {push.state === 'off' && <Button block size="lg" aria-disabled={push.busy} onClick={() => void push.on()}><BellRing />{t('notify.on')}</Button>}
      {push.state === 'on' && <Button block variant="secondary" aria-disabled={push.busy} onClick={() => void push.off()}>{t('notify.off')}</Button>}
      {push.state === 'install' && <Button asChild block size="lg"><Link href="/app/install">{t('install.now')}</Link></Button>}
      {push.message && <p role="alert" className="font-medium text-danger">{push.message}</p>}
    </div>
  )
}

const KEY = 'push-card'

/** Offered beside the news it is about, once, and never again after "later". */
export function PushCard({ publicKey }: { publicKey: string }) {
  const t = useT()
  const push = usePush(publicKey)
  const [closed, setClosed] = useState(false)
  if (push.state !== 'off' || closed || localStorage.getItem(KEY)) return null
  const close = () => { localStorage.setItem(KEY, 'closed'); setClosed(true) }
  return (
    <aside className="my-4 rounded-lg bg-accent-soft p-4">
      <p className="font-semibold">{t('notify.card')}</p>
      <div className="mt-3 flex gap-2">
        <Button size="sm" aria-disabled={push.busy} onClick={() => void push.on()}>{t('notify.on')}</Button>
        <Button size="sm" variant="quiet" onClick={close}>{t('install.later')}</Button>
      </div>
      {push.message && <p role="alert" className="mt-2 font-medium text-danger">{push.message}</p>}
    </aside>
  )
}
