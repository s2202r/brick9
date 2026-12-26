import { useMemo, useSyncExternalStore } from 'react'
import { readAway, type AwayData, type QueuedLead } from '@/lib/domain/offline'

/* This phone's own copy of the day, and leads waiting for a network. It belongs to one person at a time:
   it goes on logout and as soon as somebody else logs in. */
const DATA = 'away-data'
const QUEUE = 'away-leads'
const CHANGED = 'away-changed'

const get = (key: string) => { try { return localStorage.getItem(key) } catch { return null } }
const put = (key: string, value: unknown) => {
  try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(value)) } catch { return false }
  window.dispatchEvent(new Event(CHANGED))
  return true
}
const subscribe = (notify: () => void) => {
  window.addEventListener(CHANGED, notify)
  window.addEventListener('storage', notify)
  return () => { window.removeEventListener(CHANGED, notify); window.removeEventListener('storage', notify) }
}
const readQueue = (text: string | null): { member: string; leads: QueuedLead[] } | null => { try { return JSON.parse(text ?? 'null') } catch { return null } }

let wipes = 0
/** Changes with every wipe, so that an answer still on its way when somebody logs out is not kept. */
export const wipeCount = () => wipes
export const wipePhone = () => { wipes++; put(DATA, null); put(QUEUE, null) }
export const queued = () => readQueue(get(QUEUE))?.leads ?? []

/** Clears what an earlier person left on this phone. */
export function belongsTo(member: string) {
  const [data, queue] = [readAway(get(DATA)), readQueue(get(QUEUE))]
  if ((data && data.member !== member) || (queue && queue.member !== member)) wipePhone()
}
export function saveAway(data: AwayData) {
  belongsTo(data.member)
  put(DATA, data)
}
/** False when the phone has no room to keep it, so that the lead is not lost silently. */
export function queueLead(member: string, lead: Omit<QueuedLead, 'id' | 'at'>): boolean {
  belongsTo(member)
  return put(QUEUE, { member, leads: [...queued(), { ...lead, id: crypto.randomUUID(), at: new Date().toISOString() }] })
}
export function settleLead(id: string, problem?: string) {
  const queue = readQueue(get(QUEUE))
  if (!queue) return
  const leads = problem === undefined ? queue.leads.filter((l) => l.id !== id) : queue.leads.map((l) => (l.id === id ? { ...l, problem } : l))
  put(QUEUE, leads.length ? { ...queue, leads } : null)
}

export function useAway(): AwayData | null {
  const text = useSyncExternalStore(subscribe, () => get(DATA), () => null)
  return useMemo(() => readAway(text), [text])
}
export function useQueued(): QueuedLead[] {
  const text = useSyncExternalStore(subscribe, () => get(QUEUE), () => null)
  return useMemo(() => readQueue(text)?.leads ?? [], [text])
}

const onLine = (notify: () => void) => {
  window.addEventListener('online', notify)
  window.addEventListener('offline', notify)
  return () => { window.removeEventListener('online', notify); window.removeEventListener('offline', notify) }
}
export const useOnline = () => useSyncExternalStore(onLine, () => navigator.onLine, () => true)
