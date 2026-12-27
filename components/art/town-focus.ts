import type { Group } from '@/lib/domain/property'

/** What the visitor has picked in the search, told to the 3D town behind it, which then lights only those. */
let picked: Group | null = null
const listeners = new Set<() => void>()
export const townFocus = {
  get: () => picked,
  set: (to: Group | null) => { picked = to; listeners.forEach((l) => l()) },
  subscribe: (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } },
}
