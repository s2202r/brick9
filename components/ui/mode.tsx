'use client'
import { Moon, Sun } from 'lucide-react'
import { useT } from '@/lib/i18n/client'
import { cn } from '@/lib/utils'

/** Light or dark. Until it is pressed, the page follows the phone. The choice is kept for a year in a cookie, so the next page already arrives in it. */
export function ModeButton({ className, words }: { className?: string; words?: boolean }) {
  const t = useT()
  const flip = () => {
    const root = document.documentElement
    const dark = root.dataset.mode ? root.dataset.mode === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches
    root.dataset.mode = dark ? 'light' : 'dark'
    document.cookie = `mode=${root.dataset.mode}; path=/; max-age=31536000; samesite=lax`
  }
  return (
    <button type="button" onClick={flip} className={cn('press inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-full border border-line bg-surface text-ink', words && 'px-4 font-medium', className)}>
      <Moon className="when-light size-5" aria-hidden /><Sun className="when-dark size-5" aria-hidden /><span className={words ? undefined : 'sr-only'}>{t('common.mode')}</span>
    </button>
  )
}
