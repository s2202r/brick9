import { NextResponse } from 'next/server'
import { z } from 'zod'
import { staffPage } from '@/lib/server/access'
import { getSite } from '@/lib/server/site'
import { openFile } from '@/lib/server/files'

const TABLES = { paper: 'care_papers', bill: 'care_costs' } as const

/** Opens a private paper or bill through a link that dies after a minute. RLS decides who may. */
export async function GET(_: Request, { params }: { params: Promise<{ site: string; kind: string; id: string }> }) {
  const { site: segment, id, kind } = await params
  const site = await getSite(segment)
  const staff = await staffPage(site)
  const missing = new NextResponse(null, { status: 404 })
  const wanted = z.enum(['paper', 'bill']).safeParse(kind)
  if (!staff || !wanted.success || !z.uuid().safeParse(id).success) return missing
  const { data } = await staff.db.from(TABLES[wanted.data]).select('path').eq('tenant_id', site.tenantId).eq('id', id).maybeSingle()
  if (!data?.path) return missing
  const { data: link } = await staff.db.storage.from('care').createSignedUrl(data.path, 60)
  return link ? openFile(link.signedUrl) : missing
}
