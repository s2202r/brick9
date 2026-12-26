/** The database holds the same limit. */
export const MAX_SLIDES = 5

/** A picture's own name: its path without the folder. Safe to show in a form. */
export const pictureName = (path: string) => path.split('/').at(-1)!

/** Moves one picture to the front, or takes it out. Null when it is not there any more. */
export function changeSlides(paths: string[], name: string, change: string): string[] | null {
  const path = paths.find((p) => pictureName(p) === name)
  if (!path || (change !== 'first' && change !== 'remove')) return null
  const rest = paths.filter((p) => p !== path)
  return change === 'first' ? [path, ...rest] : rest
}
