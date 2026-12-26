import { deriveAccent, GROUND } from '@/lib/domain/theme'
import { siteInfo } from '@/lib/server/public'
import { getSite } from '@/lib/server/site'

export async function GET(_: Request, { params }: { params: Promise<{ site: string }> }) {
  const site = await getSite((await params).site)
  const { assetVersion } = await siteInfo(site.tenantId)
  const icon = (size: number, purpose: string) => ({ src: `/app-icon/${size}?v=${assetVersion}`, sizes: `${size}x${size}`, type: 'image/png', purpose })
  return Response.json({
    id: '/app', name: site.name, short_name: site.name.length > 12 ? site.name.split(' ')[0] : site.name, start_url: '/app', scope: '/', display: 'standalone',
    background_color: GROUND.light.ground, theme_color: deriveAccent(site.accent, 'light').accent, icons: [icon(192, 'any'), icon(512, 'any'), icon(512, 'maskable')],
  }, { headers: { 'Content-Type': 'application/manifest+json', 'Cache-Control': 'private, max-age=3600' } })
}
