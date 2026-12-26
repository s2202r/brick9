import { z } from 'zod'

const SIGNS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'

/** A GST number carries its own check character, so most typing mistakes can be caught without asking anybody. */
export function gstinOk(text: string): boolean {
  if (!/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(text)) return false
  let sum = 0
  for (let i = 0; i < 14; i++) {
    const n = SIGNS.indexOf(text[i]!) * (i % 2 ? 2 : 1)
    sum += Math.floor(n / 36) + (n % 36)
  }
  return SIGNS[(36 - (sum % 36)) % 36] === text[14]
}

/** Where brokers send money by bank transfer. The platform admin fills it in. */
export const bankDetails = z.object({ name: z.string(), account: z.string(), ifsc: z.string(), bank: z.string(), upi: z.string(), note: z.string() })
export type BankDetails = z.infer<typeof bankDetails>

/** A bank's reference (UTR), however it was typed. Null when it cannot be one. */
export function transferReference(text: string): string | null {
  const clean = text.toUpperCase().replace(/[\s/-]/g, '')
  return /^[A-Z0-9]{6,40}$/.test(clean) ? clean : null
}

const entity = z.object({ id: z.string(), order_id: z.string().nullish(), amount: z.number().int().nullish(), currency: z.string().nullish() })
const event = z.object({ event: z.string().max(60), payload: z.object({ payment: z.object({ entity }).optional(), order: z.object({ entity: z.object({ id: z.string() }) }).optional() }).default({}) })

/** The five facts we need from the payment company's message. It also holds the payer's phone and email, which stop here. */
export function readPaymentEvent(json: unknown): { kind: string; order: string | null; payment: string | null; amount: number | null; currency: string | null } | null {
  const e = event.safeParse(json).data
  if (!e) return null
  const p = e.payload.payment?.entity
  return { kind: e.event, order: p?.order_id ?? e.payload.order?.entity.id ?? null, payment: p?.id ?? null, amount: p?.amount ?? null, currency: p?.currency ?? null }
}

/** One cell of a CSV file. A value that a spreadsheet would run as a formula is made harmless; a phone number stays as it is. */
export function csvCell(value: unknown): string {
  if (value === null || value === undefined) return ''
  let text = typeof value === 'object' ? JSON.stringify(value) : String(value)
  if (/^[=@\t\r]|^[+-](?![\d.]+$)/.test(text)) text = `'${text}`
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}
/** Starts with a mark that makes Excel read Hindi correctly. */
export const csvFile = (columns: string[], rows: Record<string, unknown>[]) => `\ufeff${[columns, ...rows.map((r) => columns.map((c) => r[c]))].map((line) => line.map(csvCell).join(',')).join('\r\n')}\r\n`
