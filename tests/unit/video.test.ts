import { describe, expect, it } from 'vitest'
import { parseVideoLink, videoPage, videoPlayer } from '@/lib/domain/video'

const ID = 'dQw4w9WgXcQ'
describe('video links', () => {
  it.each([
    [`https://www.youtube.com/watch?v=${ID}&t=42s`, 'youtube', ID],
    [`https://m.youtube.com/watch?app=desktop&v=${ID}`, 'youtube', ID],
    [`https://youtu.be/${ID}?si=abc`, 'youtube', ID],
    [`youtube.com/live/${ID}`, 'youtube', ID],
    [`https://youtube.com/shorts/${ID}?feature=share`, 'short', ID],
    ['https://www.instagram.com/reel/Cabc_-12345/?igsh=xyz==', 'reel', 'Cabc_-12345'],
    ['https://instagram.com/reels/Cabc_-12345/', 'reel', 'Cabc_-12345'],
    ['https://www.instagram.com/some.dealer/reel/Cabc_-12345/', 'reel', 'Cabc_-12345'],
    [`Dekhiye mera plot https://youtu.be/${ID} aaj hi`, 'youtube', ID],
  ])('reads %s', (link, kind, code) => expect(parseVideoLink(link)).toEqual({ kind, code }))

  it.each([
    '', 'hello', 'javascript:alert(1)', 'https://evil.example/reel/Cabc_-12345', `https://youtube.com.evil.example/watch?v=${ID}`, `https://notyoutube.com/watch?v=${ID}`,
    'https://www.youtube.com/watch?v=short', 'https://www.youtube.com/@channel', `https://www.youtube.com/playlist?list=${ID}`,
    'https://www.instagram.com/some.dealer/', 'https://www.instagram.com/p/Cabc_-12345/', 'https://www.instagram.com/share/reel/BAxyz12345', 'https://www.instagram.com/reel/',
  ])('refuses %s', (link) => expect(parseVideoLink(link)).toBeNull())

  it('builds addresses only on YouTube and Instagram', () => {
    expect(videoPlayer({ kind: 'short', code: ID })).toContain(`https://www.youtube-nocookie.com/embed/${ID}?`)
    expect(videoPlayer({ kind: 'reel', code: 'Cabc' })).toBe('https://www.instagram.com/reel/Cabc/embed/')
    expect(videoPage({ kind: 'short', code: ID })).toBe(`https://www.youtube.com/shorts/${ID}`)
  })
})
