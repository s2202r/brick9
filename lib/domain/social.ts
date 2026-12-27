/** The services a dealer can link to. The database allows the same addresses (private.good_social). */
const SERVICES = {
  instagram: { name: 'Instagram', hosts: /^(www\.)?instagram\.com$/, handle: 'https://www.instagram.com/' },
  facebook: { name: 'Facebook', hosts: /^(www\.|m\.|web\.)?(facebook\.com|fb\.com)$/, handle: 'https://www.facebook.com/' },
  youtube: { name: 'YouTube', hosts: /^(www\.|m\.)?youtube\.com$/, handle: 'https://www.youtube.com/@' },
  x: { name: 'X (Twitter)', hosts: /^(www\.|mobile\.)?(x\.com|twitter\.com)$/, handle: 'https://x.com/' },
  linkedin: { name: 'LinkedIn', hosts: /^([a-z]{2,3}\.)?(www\.)?linkedin\.com$/, handle: null },
} as const
export type Social = keyof typeof SERVICES
export const SOCIAL = Object.keys(SERVICES) as Social[]
export const socialName = (s: Social) => SERVICES[s].name

/** Reads a pasted address or a plain @name. Null when it is not a page on that service. */
export function readSocial(service: Social, text: string): string | null {
  const { hosts, handle } = SERVICES[service]
  const typed = text.trim()
  if (handle && /^@?[A-Za-z0-9._-]{2,60}$/.test(typed) && !/\.com$/i.test(typed)) return handle + typed.replace(/^@/, '')
  let url: URL
  try { url = new URL(/^https?:\/\//i.test(typed) ? typed : `https://${typed}`) } catch { return null }
  if (!hosts.test(url.hostname) || url.port || url.username || url.pathname.length < 2) return null
  // Only facebook's old profile address needs what follows the question mark; elsewhere it is tracking.
  const id = service === 'facebook' && url.pathname === '/profile.php' ? url.searchParams.get('id') : null
  const clean = `https://${url.hostname}${url.pathname.replace(/\/+$/, '')}${id ? `?id=${encodeURIComponent(id)}` : ''}`
  return /^https:\/\/[a-z.]+\/[A-Za-z0-9._/?=&%@-]+$/.test(clean) && clean.length <= 200 ? clean : null
}
