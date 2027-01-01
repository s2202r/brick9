import { NextResponse } from 'next/server'
import { z } from 'zod'
import { PAPER_KINDS } from '@/lib/domain/types'
import { staffPage } from '@/lib/server/access'
import { getSite } from '@/lib/server/site'
import { openFile } from '@/lib/server/files'

/** Opens a private paper through a link that dies after a minute. */
export async function GET(_: Request, { params }: { params: Promise<{ site: string; id: string; kind: string }> }) {
  const { site: segment, id, kind } = await params
  const site = await getSite(segment)
  const staff = await staffPage(site, ['owner', 'manager'])
  const missing = new NextResponse(null, { status: 404 })
  if (!staff || !z.uuid().safeParse(id).success || !z.enum(PAPER_KINDS).safeParse(kind).success) return missing
  const { data } = await staff.db.from('plot_checks').select('document_path').eq('tenant_id', site.tenantId).eq('plot_id', id).eq('kind', kind).maybeSingle()
  if (!data?.document_path) return missing
  const { data: link } = await staff.db.storage.from('plot-documents').createSignedUrl(data.document_path, 60)
  return link ? openFile(link.signedUrl) : missing
}
