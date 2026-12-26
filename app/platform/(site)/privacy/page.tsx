import { PlatformPolicy } from '@/components/platform/policy'
import { pageTitle } from '@/lib/server/lang'

export const generateMetadata = pageTitle('policy.privacy')
export default function Page() { return <PlatformPolicy name="privacy" /> }
