import sharp from 'sharp'
import { DEFAULT_ACCENT, deriveAccent } from '@/lib/domain/theme'
import { squareIcon } from '@/lib/server/brand'
import { platformLook, readPlatformPicture } from '@/lib/server/public'

/** The platform's picture in a browser tab: the one its admin uploaded, or a surveyed plot. */
export async function GET(request: Request) {
  // A phone's home screen needs a picture of dots; a browser tab takes the drawing as it is.
  const asked = Number(new URL(request.url).searchParams.get('size'))
  const size = [180, 192, 512].includes(asked) ? asked : null
  const [look, own] = [await platformLook(), await readPlatformPicture('icon')]
  const headers = { 'Cache-Control': 'public, max-age=86400' }
  if (own) return new Response(await squareIcon(own, size ?? 192), { headers: { ...headers, 'Content-Type': 'image/png' } })
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="${deriveAccent(look.accent ?? DEFAULT_ACCENT, 'light').accent}"/><path d="M9 10 22 8l2 14-16 2z" fill="none" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/></svg>`
  if (size) return new Response(new Uint8Array(await sharp(Buffer.from(svg.replaceAll('rx="8"', '')), { density: 1200 }).resize(size, size).png().toBuffer()), { headers: { ...headers, 'Content-Type': 'image/png' } })
  return new Response(svg, { headers: { ...headers, 'Content-Type': 'image/svg+xml' } })
}
