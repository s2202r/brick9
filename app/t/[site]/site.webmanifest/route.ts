import { appManifest, manifestHeaders } from '@/lib/domain/manifest'
import { siteInfo } from '@/lib/server/public'
import { getSite } from '@/lib/server/site'

/** The app of the visitors: the website itself. */
export async function GET(_: Request, { params }: { params: Promise<{ site: string }> }) {
  const site = await getSite((await params).site)
  const { assetVersion } = await siteInfo(site.tenantId)
  return Response.json(appManifest({ name: site.name, start: '/', accent: site.accent, icon: (size) => `/app-icon/${size}?v=${assetVersion}` }), { headers: manifestHeaders })
}
