export type PhoneFormat = { prefix: string; pattern: string }

/** Turns what a person types into E.164, or null when it cannot be a number in that country. */
export function normalisePhone(input: string, format: PhoneFormat): string | null {
  const trimmed = input.trim()
  if (/[^\d\s()+.-]/.test(trimmed)) return null
  const international = trimmed.startsWith('+') || trimmed.startsWith('00')
  let digits = trimmed.replace(/\D/g, '')
  if (trimmed.startsWith('00')) digits = digits.slice(2)

  const prefix = format.prefix.replace('+', '')
  const national = new RegExp(`^(?:${format.pattern})$`)

  if (international) {
    if (!digits.startsWith(prefix)) return null
    digits = digits.slice(prefix.length)
  } else if (!national.test(digits)) {
    // Typed as 0-number or with the country code but no plus sign.
    if (digits.startsWith('0')) digits = digits.replace(/^0+/, '')
    if (!national.test(digits) && digits.startsWith(prefix)) digits = digits.slice(prefix.length)
  }
  return national.test(digits) ? `+${prefix}${digits}` : null
}

export function maskPhone(e164: string): string {
  return `${e164.slice(0, 3)} ${'•'.repeat(Math.max(0, e164.length - 6))}${e164.slice(-3)}`
}
