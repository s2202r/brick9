'use client'
import { X } from 'lucide-react'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { InstallButton, useInstall } from '@/components/ui/install'
import { Sheet } from '@/components/ui/sheet'
import { useT } from '@/lib/i18n/client'

const KEY = 'install-later'
const DAYS = 14
const WAIT_MS = 2500
const phoneKind = () => (/iPhone|iPad/.test(navigator.userAgent) ? 'iphone' : /Android/.test(navigator.userAgent) ? 'android' : null)
const asked = () => { try { return Number(localStorage.getItem(KEY)) > Date.now() } catch { return false } }
const STEPS = { iphone: ['install.ios1', 'install.ios2', 'install.ios3'], android: ['install.android1', 'install.android2'] } as const

/** Stands inside the sticky header, just below it. Offers a visitor on a phone to keep this website as an app. It waits a moment, leaves forms alone, and stays away for two weeks once closed. */
export function InstallNotice({ icon }: { icon: string }) {
  const t = useT()
  const path = usePathname()
  const app = useInstall()
  const [kind, setKind] = useState<'iphone' | 'android' | null>(null)
  const [steps, setSteps] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => { if (!asked()) setKind(phoneKind()) }, WAIT_MS)
    return () => clearTimeout(timer)
  }, [])
  if (!kind || app === 'installed' || /^\/(book|my-visit|post-|signup|onboarding|privacy|report)/.test(path)) return null
  const close = () => { try { localStorage.setItem(KEY, String(Date.now() + DAYS * 86_400_000)) } catch {} setKind(null) }
  return (
    <aside aria-label={t('install.title')} className="notice-in card lit absolute inset-x-3 top-full mx-auto mt-2 flex max-w-md items-center gap-2.5 rounded-xl py-2 pr-1 pl-3 shadow-lift">
      <img src={icon} alt="" className="size-10 shrink-0 rounded-md" />
      <p className="min-w-0 flex-1 leading-tight font-bold">{t('install.title')}</p>
      {app === 'ready' ? <InstallButton small /> : (
        <Sheet title={t('install.title')} open={steps} onOpenChange={setSteps} trigger={<Button size="sm">{t('install.now')}</Button>}>
          <ol className="mb-6 list-decimal space-y-3 pl-6 text-lg marker:font-bold marker:text-accent-text">{STEPS[kind].map((s) => <li key={s}>{t(s)}</li>)}</ol>
        </Sheet>
      )}
      <button type="button" aria-label={t('install.later')} onClick={close} className="grid size-11 shrink-0 place-items-center rounded-full text-ink-soft"><X className="size-5" aria-hidden /></button>
    </aside>
  )
}
