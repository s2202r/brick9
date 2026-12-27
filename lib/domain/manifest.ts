import { deriveAccent, GROUND } from './theme'

/** What a phone needs to keep a website as an app. The team's app and the visitors' app of one dealer are two apps, told apart by where they start. */
export function appManifest({ name, start, accent, icon }: { name: string; start: '/' | '/app'; accent: string; icon: (size: number) => string }) {
  const of = (size: number, purpose: string) => ({ src: icon(size), sizes: `${size}x${size}`, type: 'image/png', purpose })
  return {
    id: start, name, short_name: name.length > 12 ? name.split(' ')[0] : name, start_url: start, scope: '/', display: 'standalone',
    background_color: GROUND.light.ground, theme_color: deriveAccent(accent, 'light').accent, icons: [of(192, 'any'), of(512, 'any'), of(512, 'maskable')],
  }
}
export const manifestHeaders = { 'Content-Type': 'application/manifest+json', 'Cache-Control': 'private, max-age=3600' }
