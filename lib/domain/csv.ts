/** Small RFC 4180 reader: quoted fields, doubled quotes, CRLF, and a leading byte order mark. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  const src = text.replace(/^\uFEFF/, '')
  for (let i = 0; i < src.length; i++) {
    const c = src[i]!
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') { field += '"'; i++ }
      else if (c === '"') quoted = false
      else field += c
    } else if (c === '"' && field === '') quoted = true
    else if (c === ',') { row.push(field); field = '' }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++
      row.push(field); rows.push(row); row = []; field = ''
    } else field += c
  }
  if (quoted) throw new Error('unclosed_quote')
  if (field !== '' || row.length) { row.push(field); rows.push(row) }
  return rows.filter((r) => r.some((f) => f.trim() !== ''))
}

export const LOCATION_COLUMNS = ['state', 'state_hi', 'district', 'district_hi', 'city', 'city_hi', 'area', 'area_hi', 'lat', 'lng'] as const
export type LocationRow = Partial<Record<(typeof LOCATION_COLUMNS)[number], string>>

export const MAX_IMPORT_ROWS = 2000

export function parseLocationCsv(text: string): { rows: LocationRow[] } | { error: string; detail?: string } {
  let table: string[][]
  try { table = parseCsv(text) } catch { return { error: 'unclosed_quote' } }
  const header = table[0]?.map((h) => h.trim().toLowerCase())
  if (!header || table.length < 2) return { error: 'empty' }
  const missing = ['state', 'district', 'city', 'area'].filter((c) => !header.includes(c))
  if (missing.length) return { error: 'missing_columns', detail: missing.join(', ') }
  if (table.length - 1 > MAX_IMPORT_ROWS) return { error: 'too_many_rows', detail: String(MAX_IMPORT_ROWS) }
  return {
    rows: table.slice(1).map((cells) =>
      Object.fromEntries(LOCATION_COLUMNS.map((c) => [c, cells[header.indexOf(c)]?.trim() ?? ''])),
    ),
  }
}
