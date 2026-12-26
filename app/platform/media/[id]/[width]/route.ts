import { sized } from '@/lib/server/brand'
import { readPlatformPicture } from '@/lib/server/public'

/** The platform website's logo and home page photos. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string; width: string }> }) {
  const p = await params
  return sized(await readPlatformPicture(p.id), p.width)
}
