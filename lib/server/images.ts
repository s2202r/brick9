import 'server-only'
import sharp from 'sharp'

export const MAX_UPLOAD_BYTES = 4_000_000

/** Decodes and writes the picture again, so camera data such as the GPS position cannot survive. Null when it is not a picture. */
export async function cleanPhoto(file: File): Promise<Buffer | null> {
  if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) return null
  try {
    return await sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 50_000_000 })
      .rotate() // apply the camera's rotation before its note about it is dropped
      .resize(2000, 2000, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer()
  } catch {
    return null
  }
}

/** A PDF or a photo of the paper. The content decides, not the name. */
export async function cleanDocument(file: File): Promise<{ body: Buffer; type: string; ext: string } | null> {
  if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) return null
  const body = Buffer.from(await file.arrayBuffer())
  if (body.subarray(0, 5).toString('latin1') === '%PDF-') return { body, type: 'application/pdf', ext: 'pdf' }
  const photo = await cleanPhoto(file)
  return photo && { body: photo, type: 'image/webp', ext: 'webp' }
}
