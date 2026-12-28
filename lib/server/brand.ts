import 'server-only'
import { randomUUID } from 'node:crypto'
import sharp from 'sharp'
import { MAX_SLIDES } from '@/lib/domain/slides'
import type { Staff } from './access'
import { cleanPhoto } from './images'
import { dbFail, fail, type ActionState } from './result'

type Db = Staff['db']
export const removePictures = async (db: Db, paths: (string | null)[], bucket: 'brand' | 'works' = 'brand') => { const old = paths.filter((p): p is string => !!p); if (old.length > 0) await db.storage.from(bucket).remove(old) }

/** Checks and stores pictures in one owner's folder: a tenant's id, or "platform". Leaves nothing behind when one of them is bad. */
export async function storePictures(db: Db, folder: string, files: File[], bucket: 'brand' | 'works' = 'brand'): Promise<{ paths: string[] } | { failed: ActionState }> {
  const bodies = await Promise.all(files.map(cleanPhoto))
  if (bodies.some((b) => b === null)) return { failed: await fail('plots.badPhoto') }
  const paths: string[] = []
  for (const body of bodies) {
    const path = `${folder}/${randomUUID()}.webp`
    const { error } = await db.storage.from(bucket).upload(path, body!, { contentType: 'image/webp' })
    if (error) { await removePictures(db, paths, bucket); return { failed: await dbFail(error) } }
    paths.push(path)
  }
  return { paths }
}

/** The line under the logo, and whether the name stands beside it. */
export const taglineFrom = (form: FormData) => { const text = String(form.get('tagline') ?? '').trim(); return text.length > 60 || /[<>\p{Cc}]/u.test(text) ? null : { text, showName: form.get('showName') === 'on' } }

export const filesOf = (form: FormData, name: string) => form.getAll(name).filter((f): f is File => f instanceof File && f.size > 0)

/** The logo and the tab icon out of a form: a new file replaces, a ticked box removes, otherwise it stays. "added" is what to delete if saving fails. */
export async function marksFrom(db: Db, folder: string, form: FormData, now: { logo: string | null; icon: string | null }) {
  const next = { logo: form.get('noLogo') === 'on' ? null : now.logo, icon: form.get('noIcon') === 'on' ? null : now.icon }
  const added: string[] = []
  for (const kind of ['logo', 'icon'] as const) {
    const [file] = filesOf(form, kind)
    if (!file) continue
    const stored = await storePictures(db, folder, [file])
    if ('failed' in stored) { await removePictures(db, added); return stored }
    next[kind] = stored.paths[0]!
    added.push(stored.paths[0]!)
  }
  return { ...next, added, old: [now.logo !== next.logo && now.logo, now.icon !== next.icon && now.icon].map((p) => p || null) }
}

/** New photos for the slider, after those already there. */
export async function newSlides(db: Db, folder: string, form: FormData, now: string[]) {
  const files = filesOf(form, 'slides')
  if (files.length === 0) return { failed: await fail('plots.choosePhoto') }
  if (now.length + files.length > MAX_SLIDES) return { failed: await fail('look.tooManySlides', { n: MAX_SLIDES }) }
  return storePictures(db, folder, files)
}

/** A square icon from whatever shape was uploaded. Phones turn see-through home screen icons black, so only the browser tab's size (192) keeps them. */
export async function squareIcon(file: Buffer, size: number) {
  const icon = sharp(file).resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
  return new Uint8Array(await (size === 192 ? icon : icon.flatten({ background: '#ffffff' })).png().toBuffer())
}
export const WIDTHS = [480, 960, 1600]
/** A picture made smaller for a phone, or null when that width is not offered. */
export async function sized(file: Buffer | null, width: string): Promise<Response> {
  const w = WIDTHS.find((x) => String(x) === width)
  if (!file || !w) return new Response(null, { status: 404 })
  const body = await sharp(file).resize(w, undefined, { withoutEnlargement: true }).webp({ quality: w === 480 ? 68 : 74 }).toBuffer()
  // The address belongs to one hostname. Short at the edge, so a plot taken down does not leave its photos behind for long.
  return new Response(new Uint8Array(body), { headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=3600, s-maxage=300' } })
}
