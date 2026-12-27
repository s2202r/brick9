import { createHmac } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { buyerWish, isPushAddress, newsLink, outcomeOfError, outcomeOfPush, outcomeOfWhatsApp, templateValue, templateValues } from '@/lib/domain/messages'
import { isNetworkError, nextDate, readAway, visitsOn, type AwayData } from '@/lib/domain/offline'
import { sameSecret, verifyMeta } from '@/lib/server/webhook'

describe('what became of a message', () => {
  it('may be tried again only when nothing can have been sent', () => {
    expect(outcomeOfWhatsApp(200, 'wamid.1', undefined)).toEqual({ result: 'accepted', id: 'wamid.1' })
    expect(outcomeOfWhatsApp(200, undefined, undefined).result).toBe('unsure')
    for (const status of [500, 502, 503, 504]) expect(outcomeOfWhatsApp(status, undefined, 131000).result).toBe('unsure')
    for (const code of [4, 80007, 130429, 131056]) expect(outcomeOfWhatsApp(400, undefined, code).result).toBe('retry')
    expect(outcomeOfWhatsApp(400, undefined, 131026)).toEqual({ result: 'refused', error: '131026' })
    expect(outcomeOfWhatsApp(404, undefined, 132001).result).toBe('refused')
    expect(outcomeOfWhatsApp(401, undefined, 190).result).toBe('retry')
  })
  it('is unknown when the line breaks after connecting', () => {
    const broken = (code: string) => Object.assign(new TypeError('fetch failed'), { cause: { code } })
    for (const code of ['ECONNREFUSED', 'ENOTFOUND', 'UND_ERR_CONNECT_TIMEOUT']) expect(outcomeOfError(broken(code)).result).toBe('retry')
    for (const code of ['ECONNRESET', 'UND_ERR_SOCKET', 'UND_ERR_HEADERS_TIMEOUT', 'EPIPE']) expect(outcomeOfError(broken(code)).result).toBe('unsure')
    expect(outcomeOfError(new DOMException('late', 'TimeoutError')).result).toBe('unsure')
    expect([201, 429, 410, 500].map((s) => outcomeOfPush(s).result)).toEqual(['accepted', 'retry', 'refused', 'unsure'])
  })
})

describe('messages', () => {
  it('fills a template with five values that WhatsApp accepts', () => {
    expect(templateValue(' a\n\tb     c ')).toBe('a b c')
    expect(templateValue('  ')).toBe('-')
    expect(templateValues({ lead: 'Buyer', tenant: 'Dealer', date: '2026-01-05', from: '10:00', to: '11:00' }, 'https://x.example/v/1', 'hi-Latn')).toEqual(['Buyer', 'Dealer', '5 Jan 2026', '10:00 am - 11:00 am', 'https://x.example/v/1'])
  })
  it('hears "stop" in every language, and only when it is all that was said', () => {
    for (const said of ['STOP', ' stop. ', 'Band karo!', 'बंद करें', 'બંધ', 'ਬੰਦ', 'थांबवा']) expect(buyerWish(said)).toBe('stop')
    for (const said of ['Please don’t stop', 'band kab hota hai', '', 'ok']) expect(buyerWish(said)).toBe('other')
    expect(buyerWish('Start')).toBe('start')
  })
  it('calls only real push services', () => {
    for (const ok of ['https://fcm.googleapis.com/fcm/send/x', 'https://updates.push.services.mozilla.com/wpush/v2/x', 'https://web.push.apple.com/x', 'https://wns2-pn1p.notify.windows.com/w/?token=x']) expect(isPushAddress(ok)).toBe(true)
    for (const bad of ['http://fcm.googleapis.com/x', 'https://169.254.169.254/x', 'https://localhost/x', 'https://fcm.googleapis.com.evil.example/x', 'https://evilnotify.windows.com.example/x', 'https://fcm.googleapis.com:8443/x', 'https://a@fcm.googleapis.com/x', 'nonsense']) expect(isPushAddress(bad)).toBe(false)
    expect(isPushAddress('http://localhost:3102/push/1')).toBe(false)
    expect(isPushAddress('http://localhost:3102/push/1', 'localhost:3102')).toBe(true)
  })
  it('leads from a piece of news to its screen', () => {
    expect(newsLink('visit_soon', 'l', 'v')).toBe('/app/visits/v')
    expect(newsLink('lead_assigned', 'l', null)).toBe('/app/leads/l')
    expect(newsLink('privacy_request', null, null)).toBe('/app/privacy-requests')
    expect(newsLink('something_new', null, null)).toBe('/app')
  })
  it('checks who is calling', () => {
    const sign = (body: string) => `sha256=${createHmac('sha256', 'app').update(body).digest('hex')}`
    expect(verifyMeta('{"a":1}', sign('{"a":1}'), 'app')).toBe(true)
    for (const header of [sign('{"a":2}'), 'sha256=', null]) expect(verifyMeta('{"a":1}', header, 'app')).toBe(false)
    expect(sameSecret('', '')).toBe(false)
    expect(sameSecret('x', null)).toBe(false)
  })
})

describe('without a network', () => {
  const visit = (id: string, date: string, from: string) => ({ id, date, from, to: '', status: 'confirmed', mode: 'on_site', lead: '', phone: null, agent: null, plots: [] }) as AwayData['visits'][number]
  const data: AwayData = { v: 1, member: 'm', savedAt: '', zone: 'Asia/Kolkata', plots: [], areas: [], visits: [visit('b', '2026-01-31', '12:00'), visit('a', '2026-01-31', '09:00'), visit('c', '2026-02-01', '10:00')] }
  it('shows the day in order, and tomorrow becomes today', () => {
    expect(visitsOn(data, '2026-01-31').map((v) => v.id)).toEqual(['a', 'b'])
    expect(visitsOn(data, nextDate('2026-01-31')).map((v) => v.id)).toEqual(['c'])
  })
  it('ignores a damaged or older copy', () => {
    expect(readAway(JSON.stringify(data))?.member).toBe('m')
    for (const bad of [null, '', '{', '{"v":0}', '[]']) expect(readAway(bad)).toBe(null)
  })
  it('tells a lost network from a mistake in the code', () => {
    for (const said of ['Failed to fetch', 'Load failed', 'NetworkError when attempting to fetch resource.']) expect(isNetworkError(new TypeError(said))).toBe(true)
    expect(isNetworkError(new TypeError('x is not a function'))).toBe(false)
    expect(isNetworkError(new Error('Failed to fetch'))).toBe(false)
  })
})
