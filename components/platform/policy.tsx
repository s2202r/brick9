import { PolicyPage } from '@/components/public/policy'
import type { PolicyName } from '@/lib/domain/policies'
import { platformName } from '@/lib/server/platform'
import { platformTerms } from '@/lib/server/public'

/** A policy between the platform and the brokers. */
export async function PlatformPolicy({ name }: { name: PolicyName }) {
  const p = await platformTerms()
  return <PolicyPage whose="platform" name={name} us={await platformName()} platform={await platformName()} days={p.days} contact={[p.seller?.phone, p.seller?.email].filter(Boolean).join(', ') || (await platformName())} />
}
