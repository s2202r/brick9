import { pageHref, pageIsOpen, SITE_PAGES } from '@/lib/domain/pages'
import { areaPath, plotPath } from '@/lib/domain/search'
import { livePlots, siteInfo } from '@/lib/server/public'
import { getSite } from '@/lib/server/site'
import { origin } from '@/lib/server/website'

const xml = (s: string) => s.replace(/[<>&'"]/g, (c) => `&#${c.charCodeAt(0)};`)

/** This tenant's own pages, on its main address. A preview address lists nothing; a sample site is kept out by robots.txt. */
export async function GET(_: Request, { params }: { params: Promise<{ site: string }> }) {
  const site = await getSite((await params).site)
  const [info, plots, base] = await Promise.all([siteInfo(site.tenantId), livePlots(site.tenantId), origin(site)])
  const open = site.kind === 'custom'
  const paths: [string, string?][] = !open ? [] : [
    ['/'], ...(site.sells && info.cities.length > 1 ? [['/plots'] as [string]] : []),
    ...(site.sells ? info.cities : []).flatMap((c): [string][] => [[`/${c.slug}`], ...c.areas.filter((a) => plots.some((p) => p.area.id === a.id)).map((a): [string] => [areaPath(c, a)])]),
    ...plots.map((p): [string, string] => [plotPath(p), p.publishedAt.slice(0, 10)]), ['/contact'],
    ...SITE_PAGES.filter((p) => p !== 'find' && p !== 'projects' && pageIsOpen(p, { ...info, sells: site.sells }, false)).map((p): [string] => [pageHref(p)]),
  ]
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map(([path, day]) => `<url><loc>${xml(base + path)}</loc>${day ? `<lastmod>${day}</lastmod>` : ''}</url>`).join('')}</urlset>`
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=600' } })
}
