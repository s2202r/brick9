'use client'
import { Check, Languages } from 'lucide-react'
import { useCallback, useState } from 'react'
import { ActionForm } from '@/components/forms/action-form'
import { Sheet } from '@/components/ui/sheet'
import { LANGUAGES } from '@/lib/i18n'
import { useT } from '@/lib/i18n/client'
import { setLanguage } from '@/lib/server/lang-actions'
import { cn } from '@/lib/utils'

/** Each language is written in its own script, so it can be found by someone who reads no other. */
export function LanguagePicker({ className, compact, bare }: { className?: string; compact?: boolean; /** Only the sign, where a header is full. */ bare?: boolean }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const current = LANGUAGES.find((l) => l.code === t.lang)!
  const chosen = useCallback(() => setOpen(false), [])
  return (
    <Sheet title={t('lang.title')} open={open} onOpenChange={setOpen} trigger={
      <button type="button" className={cn('press inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-4 font-medium text-ink', compact && 'shrink-0 max-sm:w-11 max-sm:justify-center max-sm:px-0', bare && 'w-11 justify-center px-0', className)}>
        <Languages className="size-5" aria-hidden /><span className="sr-only">{t('lang.title')}: </span><span className={bare ? 'sr-only' : compact ? 'sr-only sm:not-sr-only' : undefined}>{current.name}</span>
      </button>
    }>
      <ActionForm action={setLanguage} onDone={chosen}>
        <ul className="grid grid-cols-2 gap-2">
          {LANGUAGES.map((l) => {
            const on = l.code === t.lang
            return (
              <li key={l.code}>
                <button type="submit" name="lang" value={l.code} lang={l.code} aria-current={on ? 'true' : undefined}
                  className={cn('press flex min-h-14 w-full items-center justify-between gap-2 rounded-lg border-2 bg-surface px-4 text-left text-lg font-semibold', on ? 'border-accent text-accent-text' : 'border-transparent')}>
                  {l.name}{on && <Check className="size-5" aria-hidden />}
                </button>
              </li>
            )
          })}
        </ul>
        {'machine' in current && <p className="mt-4 text-base text-ink-soft">{t('lang.machine')}</p>}
      </ActionForm>
    </Sheet>
  )
}
