import { describe, expect, it } from 'vitest'
import { readSocial } from '@/lib/domain/social'

describe('social media links', () => {
  it('reads a pasted link, a short one and a plain name', () => {
    expect(readSocial('instagram', '@sample.plots')).toBe('https://www.instagram.com/sample.plots')
    expect(readSocial('instagram', 'https://www.instagram.com/sample/?igsh=abc123==')).toBe('https://www.instagram.com/sample')
    expect(readSocial('youtube', 'sample')).toBe('https://www.youtube.com/@sample')
    expect(readSocial('facebook', 'facebook.com/profile.php?id=100&x=1')).toBe('https://facebook.com/profile.php?id=100')
    expect(readSocial('x', 'http://twitter.com/sample')).toBe('https://twitter.com/sample')
    expect(readSocial('linkedin', 'https://in.linkedin.com/company/sample/')).toBe('https://in.linkedin.com/company/sample')
  })
  it('refuses another site, a script and a bare home page', () => {
    for (const bad of ['javascript:alert(1)', 'https://instagram.com.evil.example/a', 'https://evil.example/instagram.com/a', 'https://instagram.com', 'https://a@instagram.com/x', 'instagram.com']) expect(readSocial('instagram', bad), bad).toBeNull()
    expect(readSocial('linkedin', 'sample')).toBeNull()
  })
})
