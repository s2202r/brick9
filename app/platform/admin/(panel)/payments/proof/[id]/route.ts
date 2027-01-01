import { NextResponse } from 'next/server'
import { z } from 'zod'
import { platformAdmin } from '@/lib/server/access'
import { openFile } from '@/lib/server/files'

/** Opens the proof of a bank transfer through a link that dies after a minute. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const [{ id }, admin] = [await params, await platformAdmin()]
  const missing = new NextResponse(null, { status: 404 })
  if (!admin || !z.uuid().safeParse(id).success) return missing
  const { data } = await admin.db.from('bank_transfers').select('proof_path').eq('id', id).maybeSingle()
  if (!data) return missing
  const { data: link } = await admin.db.storage.from('payment-proofs').createSignedUrl(data.proof_path, 60)
  return link ? openFile(link.signedUrl) : missing
}
