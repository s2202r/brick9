import { DEFAULT_ACCENT } from '@/lib/domain/theme'

/** The platform's picture in a browser tab: a surveyed plot. */
export const GET = () => new Response(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="${DEFAULT_ACCENT}"/><path d="M9 10 22 8l2 14-16 2z" fill="none" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/></svg>`, { headers: { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'public, max-age=86400' } })
