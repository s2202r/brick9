export const VIDEO_KINDS = ['youtube', 'short', 'reel'] as const
/** The database holds the same limit. */
export const MAX_VIDEOS = 6
export type Video = { kind: (typeof VIDEO_KINDS)[number]; code: string }

const YOUTUBE = /^[\w-]{11}$/
const REEL = /^[\w-]{5,40}$/

/** Reads a pasted YouTube or Instagram link, or the text a phone shares around one. Only the code is kept. */
export function parseVideoLink(text: string): Video | null {
  const found = text.trim().match(/(?<![\w.@/-])(?:https?:\/\/)?(?:[\w-]+\.)*(?:youtube\.com|youtu\.be|instagram\.com)\/[^\s<>"]+/i)?.[0]
  if (!found || !URL.canParse(/^https?:/i.test(found) ? found : `https://${found}`)) return null
  const url = new URL(/^https?:/i.test(found) ? found : `https://${found}`)
  const host = url.hostname.replace(/^(www|m)\./, '')
  const path = url.pathname.split('/').filter(Boolean)
  const youtube = (kind: 'youtube' | 'short', code: string | null | undefined) => (code && YOUTUBE.test(code) ? { kind, code } : null)
  if (host === 'youtu.be') return youtube('youtube', path[0])
  if (host === 'youtube.com') {
    if (path[0] === 'shorts') return youtube('short', path[1])
    if (path[0] === 'watch') return youtube('youtube', url.searchParams.get('v'))
    return path[0] === 'live' || path[0] === 'embed' ? youtube('youtube', path[1]) : null
  }
  if (host !== 'instagram.com') return null
  // instagram.com/reel/CODE, /reels/CODE or /name/reel/CODE. A /share/ link hides the code, so it cannot be used.
  const at = path.findIndex((p) => p === 'reel' || p === 'reels')
  const code = path[at + 1]
  return at >= 0 && at <= 1 && path[0] !== 'share' && code && REEL.test(code) ? { kind: 'reel', code } : null
}

/** Where the video lives, for opening it in its own app. */
export const videoPage = (v: Video) => ({ youtube: `https://www.youtube.com/watch?v=${v.code}`, short: `https://www.youtube.com/shorts/${v.code}`, reel: `https://www.instagram.com/reel/${v.code}/` })[v.kind]
/** The player to put inside our page. The no-cookie address is YouTube's own. */
export const videoPlayer = (v: Video) => (v.kind === 'reel' ? `https://www.instagram.com/reel/${v.code}/embed/` : `https://www.youtube-nocookie.com/embed/${v.code}?autoplay=1&playsinline=1&rel=0`)
