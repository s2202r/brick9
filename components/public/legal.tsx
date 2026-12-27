import { PolicyPage } from '@/components/public/policy'
import type { PolicyName } from '@/lib/domain/policies'
import { platformName } from '@/lib/server/platform'
import { getT } from '@/lib/server/lang'
import { siteInfo } from '@/lib/server/public'
import { getSite } from '@/lib/server/site'
import { pageMeta } from '@/lib/server/website'

/** A policy on a dealer's own website. */
export async function Legal({ segment, name, children }: { segment: string; name: PolicyName; children?: React.ReactNode }) {
  const site = await getSite(segment)
  const info = await siteInfo(site.tenantId)
  return <PolicyPage whose="site" name={name} us={info.legalName || site.name} platform={await platformName()} contact={[site.contactPhone, info.email].filter(Boolean).join(', ') || site.name}>{children}</PolicyPage>
}

export async function legalMeta(segment: string, name: PolicyName, path: string) {
  const [t, site] = [await getT(), await getSite(segment)]
  return pageMeta(site, { title: t(`policy.${name}`), description: t('site.description', { tenant: site.name }), path })
}
