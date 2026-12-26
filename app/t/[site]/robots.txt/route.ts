import { getSite } from '@/lib/server/site'
import { origin } from '@/lib/server/website'

export async function GET(_: Request, { params }: { params: Promise<{ site: string }> }) {
  const site = await getSite((await params).site)
  const open = site.kind === 'custom' && !site.isSample
  const body = open ? `User-agent: *\nDisallow: /app\nDisallow: /v/\nDisallow: /my-visit/\nDisallow: /book\n\nSitemap: ${await origin(site)}/sitemap.xml\n` : 'User-agent: *\nDisallow: /\n'
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=600' } })
}
