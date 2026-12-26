import sharp from 'sharp'
import { deriveAccent } from '@/lib/domain/theme'
import { squareIcon } from '@/lib/server/brand'
import { readPicture } from '@/lib/server/public'
import { getSite } from '@/lib/server/site'

/** The tenant's own icon, or the plot outline on their colour. */
export async function GET(_: Request, { params }: { params: Promise<{ site: string; size: string }> }) {
  const { site: segment, size } = await params
  const site = await getSite(segment)
  if (!['180', '192', '512'].includes(size)) return new Response(null, { status: 404 })
  const own = await readPicture(site, 'icon')
  if (own) return new Response(await squareIcon(own, Number(size)), { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'private, max-age=86400' } })
  const { accent, onAccent } = deriveAccent(site.accent, 'light')
  const pegs = [[150, 160], [345, 135], [375, 335], [130, 365]]
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="${accent}"/><polygon points="${pegs.map((p) => p.join(',')).join(' ')}" fill="${onAccent}" fill-opacity=".18" stroke="${onAccent}" stroke-width="22" stroke-linejoin="round"/>${pegs.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="27" fill="${accent}" stroke="${onAccent}" stroke-width="18"/>`).join('')}</svg>`
  const png = await sharp(Buffer.from(svg)).resize(Number(size), Number(size)).png().toBuffer()
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'private, max-age=86400' } })
}
