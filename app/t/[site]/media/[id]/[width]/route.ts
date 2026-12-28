import { sized } from '@/lib/server/brand'
import { isBrandPicture, readPicture, readWorkPhoto } from '@/lib/server/public'
import { getSite } from '@/lib/server/site'

/** A picture anyone may see: a live plot's photo, finished work, or this tenant's logo or home page photos. Sent in one of three widths. */
export async function GET(_: Request, { params }: { params: Promise<{ site: string; id: string; width: string }> }) {
  const p = await params
  const site = await getSite(p.site)
  const known = isBrandPicture(p.id) || readWorkPhoto(p.id) !== null || /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(p.id)
  return sized(known ? await readPicture(site, p.id) : null, p.width)
}
