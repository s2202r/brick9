'use client'
import { Button } from '@/components/ui/button'
import { t } from '@/lib/i18n'

export function ErrorScreen({ reset }: { reset: () => void }) {
  return (
    <div className="mx-auto max-w-md px-4 py-16" role="alert">
      <h1 className="text-2xl font-bold">{t('errorScreen.title')}</h1>
      <p className="mt-2 mb-5 text-ink-soft">{t('errorScreen.help')}</p>
      <Button onClick={reset}>{t('errorScreen.retry')}</Button>
    </div>
  )
}
