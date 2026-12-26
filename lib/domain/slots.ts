export type Slot = { id: string; date: string; from: string; to: string; full: boolean }

/** The bookable times grouped by day, in order. */
export function byDay(slots: Slot[]): { date: string; slots: Slot[]; full: boolean }[] {
  const days = new Map<string, Slot[]>()
  for (const s of slots) days.set(s.date, [...(days.get(s.date) ?? []), s])
  return [...days].map(([date, list]) => ({ date, slots: list, full: list.every((s) => s.full) }))
}
