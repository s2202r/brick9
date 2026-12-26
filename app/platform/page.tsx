import { t } from '@/lib/i18n'
import { platformName } from '@/lib/server/env'

/** A holding page. Phase 5 replaces it with the marketing page and sign-up. */
export default function PlatformHome() {
  return (
    <main className="mx-auto max-w-md px-4 py-24">
      <h1 className="text-3xl font-bold">{platformName()}</h1>
      <p className="mt-2 text-ink-soft">{t('platform.soon')}</p>
    </main>
  )
}
