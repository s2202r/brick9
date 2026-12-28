'use client'
import { useEffect, useId, useRef, useState } from 'react'
import { useT } from '@/lib/i18n/client'

const LIMIT = 4_000_000

/** Phone photos are often 5 MB or more. Redrawing them smaller here saves the agent's data and drops the camera's notes, GPS included. The server does it again. */
export async function smaller(file: File): Promise<File> {
  if (!file.type.startsWith('image/')) return file
  try {
    const picture = await createImageBitmap(file, { imageOrientation: 'from-image' })
    const scale = Math.min(1, 1800 / Math.max(picture.width, picture.height))
    // A JPEG turns the see-through parts of a logo black.
    const type = file.type === 'image/png' || file.type === 'image/webp' ? 'image/webp' : 'image/jpeg'
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(picture.width * scale)
    canvas.height = Math.round(picture.height * scale)
    canvas.getContext('2d')!.drawImage(picture, 0, 0, canvas.width, canvas.height)
    picture.close()
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, type, 0.82))
    return blob ? new File([blob], 'photo', { type: blob.type }) : file
  } catch {
    return file // The server decides whether it can read it.
  }
}

export function FileField({ label, name, accept, multiple, hint }: { label: string; name: string; accept: string; multiple?: boolean; hint?: string }) {
  const t = useT()
  const id = useId()
  const [note, setNote] = useState<{ bad: boolean; text: string } | null>(null)
  const field = useRef<HTMLInputElement>(null)
  async function prepare() {
    const input = field.current
    if (!input) return
    setNote({ bad: false, text: t('file.preparing') })
    const files = await Promise.all([...(input.files ?? [])].map(smaller))
    const list = new DataTransfer()
    const fits = files.reduce((sum, f) => sum + f.size, 0) <= LIMIT
    if (fits) for (const file of files) list.items.add(file)
    input.files = list.files
    setNote(fits ? (files.length > 0 ? { bad: false, text: t('file.ready', { n: files.length }) } : null) : { bad: true, text: t('file.tooBig') })
  }
  // On a slow phone a file can be picked before this code has loaded.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (field.current?.files?.length) void prepare() }, [])
  return (
    <div>
      <label htmlFor={id} className="mb-1 block font-medium">{label}</label>
      <input
        id={id} type="file" name={name} accept={accept} multiple={multiple} aria-describedby={`${id}-hint`}
        className="block min-h-12 w-full rounded-md border border-line-strong/70 bg-surface p-2 text-base file:mr-3 file:min-h-8 file:rounded-sm file:border-0 file:bg-sunken file:px-3 file:font-medium file:text-ink"
        ref={field} onChange={() => void prepare()}
      />
      <p id={`${id}-hint`} role="status" className={note?.bad ? 'mt-1 font-medium text-danger' : 'mt-1 text-base text-ink-soft'}>{note?.text ?? hint}</p>
    </div>
  )
}
