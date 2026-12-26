import { AwayScreen } from '@/components/away/away-screen'
import { pageTitle } from '@/lib/server/lang'

export const generateMetadata = pageTitle('offline.title')

/** Kept on every staff phone by the service worker, so it must never contain anything about a person or a visit. */
export default function Offline() {
  return <AwayScreen />
}
