'use client'
import { BellRing } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { useT } from '@/lib/i18n/client'
import { InstallButton, useInstall } from '@/components/ui/install'
import { dropPush, savePush, testPush } from '@/lib/server/notify-actions'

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
    test: run(async () => { if (!(await testPush())) throw new Error('not sent'); setMessage(t('notify.testSent')); return 'on' }),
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
      {push.state === 'on' && <Button block size="lg" aria-disabled={push.busy} onClick={() => void push.test()}><BellRing />{t('notify.test')}</Button>}
      {push.state === 'on' && <Button block variant="secondary" aria-disabled={push.busy} onClick={() => void push.off()}>{t('notify.off')}</Button>}
      {push.state === 'install' && <Button asChild block size="lg"><Link href="/app/install">{t('install.now')}</Link></Button>}
      {push.message && <p role="status" className="font-medium">{push.message}</p>}
    </div>
  )
}

const KEY = 'app-card'

/** The app on the home screen and its notifications, offered together on the first page until both are done or it is closed. */
export function AppCard({ publicKey }: { publicKey: string | null }) {
  const t = useT()
  const push = usePush(publicKey ?? '')
  const app = useInstall()
  const [closed, setClosed] = useState(false)
  if (push.state === 'loading' || closed || localStorage.getItem(KEY)) return null
  const news = publicKey !== null && push.state === 'off'
  if (app === 'installed' && !news) return null
  const close = () => { localStorage.setItem(KEY, 'closed'); setClosed(true) }
  return (
    <aside aria-label={t('install.title')} className="card lit mb-7 flex items-start gap-4 rounded-xl p-5">
      <img src="/app-icon/192" alt="" className="size-14 shrink-0 rounded-md" />
      <div className="min-w-0 flex-1">
        <p className="text-lg leading-snug font-bold">{t('install.title')}</p>
        <p className="mt-1 leading-snug text-ink-soft">{t('install.card')}</p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {app === 'ready' ? <InstallButton small /> : app === 'steps' && <Button asChild size="sm"><Link href="/app/install">{t('install.now')}</Link></Button>}
          {news && <Button size="sm" variant={app === 'installed' ? 'primary' : 'secondary'} aria-disabled={push.busy} onClick={() => void push.on()}><BellRing />{t('notify.on')}</Button>}
          <Button size="sm" variant="quiet" onClick={close}>{t('install.later')}</Button>
        </div>
        {push.message && <p role="alert" className="mt-2 font-medium text-danger">{push.message}</p>}
      </div>
    </aside>
  )
}
