import 'server-only'
import { supabaseUrl } from './env'

/** Storage inside our own server has no public address. There proxy.ts hands a signed file out under the address the visitor is on. */
export const filesInside = () => supabaseUrl().startsWith('http://')
/** A signed link, as the browser can open it. */
export function fileLink<T extends string | null>(signed: T): T | string {
  if (!signed || !filesInside()) return signed
  const { pathname, search } = new URL(signed)
  return pathname + search
}
export const openFile = (signed: string) => new Response(null, { status: 303, headers: { Location: fileLink(signed), 'Cache-Control': 'no-store' } })
