/** What the owner sees before paying. The database works out the amount that is really charged, in the same way. */
export function creditTotal(credits: number, pricePaise: number, gstBps: number, sameState: boolean) {
  const net = credits * pricePaise
  const tax = sameState ? 2 * Math.round((net * gstBps) / 20_000) : Math.round((net * gstBps) / 10_000)
  return { net, tax, total: net + tax }
}

/** With paise, always, the way a bill is written. */
export const billRupees = (paise: number) => `₹${(paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
