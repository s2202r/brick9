const LAKH = 100_000
const CRORE = 10_000_000

export function rupeesToPaise(rupees: number): number {
  const paise = Math.round(rupees * 100)
  if (!Number.isSafeInteger(paise) || paise < 0) throw new RangeError('Amount is out of range')
  return paise
}

/** Price for a plot. The database computes the stored value the same way; this one is for previews. */
export function plotPricePaise(size: number, ratePaisePerUnit: number): number {
  const scaled = Math.round(size * 10_000)
  const price = (BigInt(scaled) * BigInt(ratePaisePerUnit) * 2n + 10_000n) / 20_000n
  const result = Number(price)
  if (!Number.isSafeInteger(result)) throw new RangeError('Price is out of range')
  return result
}

const trim = (n: number, digits: number) => n.toLocaleString('en-IN', { maximumFractionDigits: digits })

/** 1850000 rupees reads as "₹18.5 lakh", the way buyers say it. */
export function formatPriceShort(paise: number, words: { lakh: string; crore: string }): string {
  const rupees = paise / 100
  if (rupees >= CRORE) return `₹${trim(rupees / CRORE, 2)} ${words.crore}`
  if (rupees >= LAKH) return `₹${trim(rupees / LAKH, 2)} ${words.lakh}`
  return `₹${trim(rupees, 0)}`
}

export function formatRupees(paise: number): string {
  return `₹${trim(paise / 100, 2)}`
}
