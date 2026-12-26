'use client'
import { CheckCircle2 } from 'lucide-react'
import { useEffect, useSyncExternalStore } from 'react'

let current: { id: number; text: string } | null = null
let count = 0
const listeners = new Set<() => void>()
const show = (next: typeof current) => { current = next; listeners.forEach((l) => l()) }

/** A short "saved" note for work done in a sheet that has just closed. */
export const toast = (text: string) => show({ id: ++count, text })

export function Toaster() {
  const note = useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l) } }, () => current, () => null)
  useEffect(() => {
    if (!note) return
    const timer = setTimeout(() => show(null), 2600)
    return () => clearTimeout(timer)
  }, [note])
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-28 z-50 flex justify-center px-4 lg:bottom-8">
      {note && <p key={note.id} className="toast-in flex items-center gap-2 rounded-full bg-ink px-5 py-3 font-semibold text-ground shadow-lift"><CheckCircle2 className="size-5" aria-hidden />{note.text}</p>}
    </div>
  )
}
