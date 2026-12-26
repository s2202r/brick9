import sharp from 'sharp'
import { readPicture } from '@/lib/server/public'
import { getSite } from '@/lib/server/site'

const WIDTHS = [480, 960, 1600]

/** A picture anyone may see: a live plot's photo, or this tenant's logo or cover. Sent in one of three widths. */
export async function GET(_: Request, { params }: { params: Promise<{ site: string; id: string; width: string }> }) {
  const p = await params
  const site = await getSite(p.site)
  const width = WIDTHS.find((w) => String(w) === p.width)
  const known = p.id === 'logo' || p.id === 'hero' || /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(p.id)
  const file = width && known ? await readPicture(site, p.id) : null
  if (!file) return new Response(null, { status: 404 })
  const body = await sharp(file).resize(width, undefined, { withoutEnlargement: true }).webp({ quality: width === 480 ? 68 : 74 }).toBuffer()
  // The address belongs to one hostname. Short at the edge, so a plot taken down does not leave its photos behind for long.
  return new Response(new Uint8Array(body), { headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=3600, s-maxage=300' } })
}
