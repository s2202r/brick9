export type Emi = { monthly: number; interest: number; total: number }

/** The usual reducing-balance instalment, in whole paise. `ratePercent` is per year. Null when the numbers make no loan. */
export function emi(loanPaise: number, ratePercent: number, months: number): Emi | null {
  if (!Number.isSafeInteger(loanPaise) || loanPaise <= 0 || !Number.isInteger(months) || months < 1 || months > 600 || !(ratePercent >= 0 && ratePercent <= 50)) return null
  const r = ratePercent / 1200
  const monthly = Math.round(r === 0 ? loanPaise / months : (loanPaise * r) / (1 - (1 + r) ** -months))
  const total = Math.max(monthly * months, loanPaise)
  return Number.isSafeInteger(total) ? { monthly, interest: total - loanPaise, total } : null
}
