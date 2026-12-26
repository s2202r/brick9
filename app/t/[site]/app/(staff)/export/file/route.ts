import { staffAction } from '@/lib/server/access'
import { exportFiles } from '@/lib/server/export'
import { allowed } from '@/lib/server/limits'
import { zip } from '@/lib/server/zip'

export const maxDuration = 300

/** The owner's whole business as one file. Works while suspended too. */
export async function GET() {
  const staff = await staffAction(['owner'])
  if (!staff) return new Response(null, { status: 404 })
  if (!(await allowed('export', staff.site.tenantId, 10, 3600))) return new Response(null, { status: 429 })
  const { error } = await staff.db.rpc('log_export', { p_tenant: staff.site.tenantId })
  if (error) throw new Error(error.message)
  const parts = zip(exportFiles(staff))
  // The first piece is made before the answer begins, so a failure there is a clear error and not a broken file.
  const first = await parts.next()
  const body = new ReadableStream<Uint8Array>({
    start(c) { if (first.value) c.enqueue(first.value) },
    async pull(c) {
      const { value, done } = await parts.next()
      if (done) c.close()
      else c.enqueue(value)
    },
    async cancel() { await parts.return(undefined) },
  })
  return new Response(body, { headers: { 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename="${staff.site.slug}-${new Date().toISOString().slice(0, 10)}.zip"`, 'Cache-Control': 'no-store' } })
}
