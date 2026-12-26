import type { VisitMode, VisitStatus } from './visits'

/** What a staff phone keeps so that the day still works without a network. Only things this person may see anyway. */
export type AwayData = {
  v: 1
  member: string
  savedAt: string
  zone: string
  visits: {
    id: string; date: string; from: string; to: string; status: VisitStatus; mode: VisitMode; lead: string; phone: string | null; agent: string | null
    plots: { code: string; size: string; place: string; lat: number | null; lng: number | null }[]
  }[]
  plots: { id: string; code: string; size: string; place: string; price: string }[]
  areas: { id: string; name: string }[]
}

/** A lead typed without a network. It is not registered, and nobody holds it, until the server says so. */
export type QueuedLead = { id: string; name: string; phone: string; interest: string; place: string; source: string; note: string; at: string; problem?: string }

export function readAway(text: string | null): AwayData | null {
  try {
    const data = JSON.parse(text ?? 'null') as AwayData | null
    return data?.v === 1 && Array.isArray(data.visits) ? data : null
  } catch {
    return null
  }
}

/** The saved visits for a day, earliest first. What was "tomorrow" when it was saved is "today" after midnight. */
export const visitsOn = (data: AwayData, date: string) => data.visits.filter((v) => v.date === date).toSorted((a, b) => a.from.localeCompare(b.from))
export const nextDate = (date: string) => new Date(Date.parse(`${date}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10)

/** Browsers word a lost connection differently, and none of them gives it a code. */
export const isNetworkError = (error: unknown) => error instanceof TypeError && /fetch|load failed|network|connection/i.test(error.message)
