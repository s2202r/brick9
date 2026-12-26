/**
 * Fills {city}, {area} and {brand}. A value may be empty, so the text around it must still read well:
 * put optional words in square brackets, for example "Plots[ in {city}] | {brand}".
 * A bracket is dropped when any value inside it is empty.
 */
export function fillTemplate(template: string, values: Record<string, string | null | undefined>): string {
  const value = (key: string) => values[key]?.trim() ?? ''
  const fill = (text: string) => text.replace(/\{(\w+)\}/g, (_, key: string) => value(key))

  const withOptional = template.replace(/\[([^[\]]*)\]/g, (_, inner: string) => {
    const keys = [...inner.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!)
    return keys.some((k) => !value(k)) ? '' : fill(inner)
  })

  return fill(withOptional)
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.!?])/g, '$1')
    .replace(/([,|·–-])\s*(?=[,|·–-])/g, '')
    .replace(/^[\s,|·–-]+|[\s,|·–-]+$/g, '')
}
