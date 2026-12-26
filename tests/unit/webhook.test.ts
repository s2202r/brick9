import { createHmac, randomBytes } from 'node:crypto'
import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
const { verifyWebhook } = await import('@/lib/server/webhook')

const key = randomBytes(32)
const secret = `v1,whsec_${key.toString('base64')}`
const now = 1_800_000_000_000
const signed = (body: string, seconds = now / 1000, k = key) => new Headers({
  'webhook-id': 'm1', 'webhook-timestamp': String(seconds),
  'webhook-signature': `v1,${createHmac('sha256', k).update(`m1.${seconds}.${body}`).digest('base64')}`,
})

describe('SMS hook signature', () => {
  it('accepts a good one', () => expect(verifyWebhook('{}', signed('{}'), secret, now)).toBe(true))
  it('accepts either secret during a rotation', () => expect(verifyWebhook('{}', signed('{}'), `v1,whsec_${randomBytes(32).toString('base64')}|${secret}`, now)).toBe(true))
  it('refuses a changed body, another key, an old request and missing headers', () => {
    expect(verifyWebhook('{"a":1}', signed('{}'), secret, now)).toBe(false)
    expect(verifyWebhook('{}', signed('{}', now / 1000, randomBytes(32)), secret, now)).toBe(false)
    expect(verifyWebhook('{}', signed('{}', now / 1000 - 301), secret, now)).toBe(false)
    expect(verifyWebhook('{}', new Headers(), secret, now)).toBe(false)
  })
  it('refuses an empty secret', () => expect(verifyWebhook('{}', signed('{}', now / 1000, Buffer.alloc(0)), '', now)).toBe(false))
})
