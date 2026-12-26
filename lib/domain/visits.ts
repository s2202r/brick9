export const VISIT_STATUSES = ['requested', 'awaiting_buyer', 'confirmed', 'started', 'checked_in', 'completed', 'cancelled', 'no_show'] as const
export type VisitStatus = (typeof VISIT_STATUSES)[number]
export type VisitMode = 'on_site' | 'video'

/** Mirrors private.visit_can_move, which is the one that decides. Screens use this only to know which buttons to show; a test keeps the two equal. */
export function visitCanMove(from: VisitStatus, to: VisitStatus, mode: VisitMode): boolean {
  switch (from) {
    case 'requested': return to === 'awaiting_buyer' || to === 'confirmed' || to === 'cancelled'
    case 'awaiting_buyer': return to === 'confirmed' || to === 'requested' || to === 'cancelled'
    case 'confirmed': return to === 'started' || to === 'requested' || to === 'cancelled' || to === 'no_show'
    case 'started': return to === 'no_show' || to === 'cancelled' || (to === 'checked_in' && mode === 'on_site') || (to === 'completed' && mode === 'video')
    case 'checked_in': return to === 'completed'
    default: return false
  }
}

/** "10:00:00" as "10:00 am". */
export function showTime(time: string): string {
  const [h, m] = time.split(':').map(Number) as [number, number]
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`
}

export const percentToBps = (percent: number) => Math.round(percent * 100)
export const bpsToPercent = (bps: number) => String(bps / 100)
