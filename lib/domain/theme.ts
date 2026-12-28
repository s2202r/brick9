type Rgb = [number, number, number]

export function parseHex(hex: string): Rgb | null {
  const m = /^#([0-9a-f]{6})$/i.exec(hex)
  if (!m) return null
  const n = parseInt(m[1]!, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

const toHex = (rgb: Rgb) => '#' + rgb.map((c) => Math.round(Math.min(255, Math.max(0, c))).toString(16).padStart(2, '0')).join('')

function luminance(rgb: Rgb): number {
  const [r, g, b] = rgb.map((c) => {
    const s = c / 255
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }) as Rgb
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrast(a: string, b: string): number {
  const [x, y] = [parseHex(a), parseHex(b)]
  if (!x || !y) throw new Error('Expected a #rrggbb colour')
  const [l1, l2] = [luminance(x), luminance(y)].sort((p, q) => q - p) as [number, number]
  return (l1 + 0.05) / (l2 + 0.05)
}

export function mix(a: string, b: string, amount: number): string {
  const [x, y] = [parseHex(a)!, parseHex(b)!]
  return toHex(x.map((c, i) => c + (y[i]! - c) * amount) as Rgb)
}

/** Moves a colour toward `toward` in small steps until it is readable on every background given. */
function untilReadable(colour: string, backgrounds: string[], toward: string, ratio: number): string {
  for (let step = 0; step <= 50; step++) {
    const candidate = mix(colour, toward, step / 50)
    if (backgrounds.every((bg) => contrast(candidate, bg) >= ratio)) return candidate
  }
  return toward
}

/** The same values as in globals.css. */
export const GROUND = {
  light: { ground: '#f3f7f9', surface: '#ffffff', ink: '#0d1a1f' },
  dark: { ground: '#08121a', surface: '#0f1d27', ink: '#eef7f5' },
} as const

export const DEFAULT_ACCENT = '#a53a20'

type Mode = keyof typeof GROUND
export type AccentShades = { accent: string; onAccent: string; accentText: string; accentSoft: string }

/** From the tenant's one accent, derives shades that meet WCAG AA (4.5:1) in every theme. */
export function deriveAccent(input: string, mode: Mode): AccentShades {
  const base = parseHex(input) ? input.toLowerCase() : DEFAULT_ACCENT
  const { ground, surface } = GROUND[mode]
  const toward = mode === 'light' ? '#000000' : '#ffffff'
  const accentSoft = mix(surface, base, mode === 'light' ? 0.1 : 0.18)
  const accentText = untilReadable(base, [ground, surface, accentSoft], toward, 4.5)
  // The fill must stand out from the page (3:1) and carry readable text (4.5:1), both at once.
  let accent: string = toward
  let onAccent = '#ffffff'
  for (let step = 0; step <= 50; step++) {
    const fill = mix(base, toward, step / 50)
    const text = contrast('#ffffff', fill) >= contrast(GROUND.light.ink, fill) ? '#ffffff' : GROUND.light.ink
    if (contrast(text, fill) >= 4.5 && contrast(fill, ground) >= 3 && contrast(fill, surface) >= 3) {
      accent = fill
      onAccent = text
      break
    }
  }
  return { accent, onAccent, accentText, accentSoft }
}

/** The lit line of the drawings: the same hue at full strength, readable (4.8:1) on the theme's own ground. A grey stays grey. */
export function glowOf(input: string, mode: Mode): string {
  const base = parseHex(input) ? input : DEFAULT_ACCENT
  const rgb = parseHex(base)!
  const [low, high] = [Math.min(...rgb), Math.max(...rgb)]
  const pure = high - low < 24 ? base : toHex(rgb.map((c) => ((c - low) / (high - low)) * 255) as Rgb)
  return untilReadable(pure, [GROUND[mode].surface, GROUND[mode].ground], mode === 'light' ? '#000000' : '#ffffff', 4.8)
}

/** Follows the phone, unless the visitor chose a theme. `.deep` is a band whose drawings are dark in both, `.dusk` one where everything is. */
export function themeCss(accent: string, scope?: '.try'): string {
  const vars = (mode: Mode) => {
    const s = deriveAccent(accent, mode)
    return `--accent:${s.accent};--on-accent:${s.onAccent};--accent-text:${s.accentText};--accent-soft:${s.accentSoft};--glow:${glowOf(accent, mode)};`
  }
  if (scope) return `${scope}{${vars('light')}}@media (prefers-color-scheme:dark){:root:not([data-mode=light]) ${scope}{${vars('dark')}}}:root[data-mode=light] ${scope}{${vars('light')}}:root[data-mode=dark] ${scope}{${vars('dark')}}`
  return `:root,:root[data-mode=light]{${vars('light')}}@media (prefers-color-scheme:dark){:root:not([data-mode=light]){${vars('dark')}}}:root[data-mode=dark]{${vars('dark')}}.deep{--glow:${glowOf(accent, 'dark')}}.dusk{${vars('dark')}}`
}
