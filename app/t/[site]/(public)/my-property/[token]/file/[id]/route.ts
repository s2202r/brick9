import { NextResponse } from 'next/server'
import { clientFile } from '@/lib/server/care-public'
import { getSite } from '@/lib/server/site'

/** A photo or bill on the land owner's page. The token in the address is checked again for each file. */
export async function GET(_: Request, { params }: { params: Promise<{ site: string; token: string; id: string }> }) {
  const { site, token, id } = await params
  const file = await clientFile((await getSite(site)).tenantId, token, id)
  if (!file) return new NextResponse(null, { status: 404 })
  return new NextResponse(file, { headers: { 'Content-Type': file.type === 'application/pdf' ? 'application/pdf' : 'image/webp', 'Cache-Control': 'private, max-age=600', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'no-referrer' } })
}
