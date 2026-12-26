/** Screens show the country's own time; the database keeps UTC. */
const parts = (at: Date, zone: string) =>
  Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
    .formatToParts(at).map((p) => [p.type, p.value])) as Record<string, string>

export function localDate(at: Date, zone: string): string {
  const p = parts(at, zone)
  return `${p.year}-${p.month}-${p.day}`
}

/** The value a datetime-local input expects. */
export function localDateTime(at: Date, zone: string): string {
  const p = parts(at, zone)
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`
}

/** "2026-01-05T10:30" on a clock in that zone, as a UTC instant. Null when it is not a real date and time. */
export function fromLocal(local: string, zone: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)) return null
  const wanted = Date.parse(`${local}:00Z`)
  if (Number.isNaN(wanted)) return null
  // Twice, so that a clock change between the guess and the answer is corrected.
  let at = wanted
  for (let i = 0; i < 2; i++) at += wanted - Date.parse(`${localDateTime(new Date(at), zone)}:00Z`)
  return new Date(at)
}

/** Month names follow the reader's language; digits stay 0 to 9, as on Indian price tags and phones. */
const locale = (lang: string) => (lang === 'en' || lang === 'hi-Latn' ? 'en-IN' : `${lang}-IN-u-nu-latn`)

export function showDateTime(iso: string, zone: string, lang = 'en'): string {
  return new Intl.DateTimeFormat(locale(lang), { timeZone: zone, day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(iso))
}

/** For a plain date such as "2026-01-05", which has no zone. */
export function showDate(date: string, lang = 'en'): string {
  return new Intl.DateTimeFormat(locale(lang), { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${date}T00:00:00Z`))
}

export const daysUntil = (iso: string, now: Date) => Math.max(0, Math.ceil((Date.parse(iso) - now.getTime()) / 86_400_000))
