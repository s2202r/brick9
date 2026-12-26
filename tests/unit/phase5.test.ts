import { execFileSync } from 'node:child_process'
import { createHmac } from 'node:crypto'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { csvCell, csvFile, gstinOk, readPaymentEvent } from '@/lib/domain/billing'
import { billRupees, creditTotal } from '@/lib/domain/credit-total'
import { slugFrom } from '@/lib/domain/slug'
import { originOf } from '@/lib/server/env'
import { paymentProvider } from '@/lib/server/payments'
import { zip } from '@/lib/server/zip'

describe('bills', () => {
  it('catches a mistyped GSTIN', () => {
    expect(gstinOk('27AAPFU0939F1ZV')).toBe(true)
    for (const bad of ['27AAPFU0939F1ZW', '27AAPFU0993F1ZV', '27aapfu0939f1zv', '27AAPFU0939F1Z', '']) expect(gstinOk(bad)).toBe(false)
  })
  it('adds up in whole paise, as the database does', () => {
    expect(creditTotal(3, 9999, 1800, false)).toMatchObject({ net: 29997, tax: 5399, total: 35396 })
    const same = creditTotal(1, 105, 1800, true)
    expect(same.net + same.tax).toBe(same.total)
    expect(creditTotal(0, 9999, 1800, true).total).toBe(0)
    expect(billRupees(35396)).toBe('₹353.96')
    expect(billRupees(12345600)).toBe('₹1,23,456.00')
  })
  it('makes a web address from a name', () => {
    expect(slugFrom('  Sharma Plots & Homes ')).toBe('sharma-plots-homes')
    expect(slugFrom('शर्मा')).toBe('')
    expect(slugFrom('a'.repeat(39) + ' b')).toMatch(/[a-z]$/)
  })
})

describe('payment messages', () => {
  const payment = { id: 'pay_1', order_id: 'order_1', amount: 500, currency: 'INR', email: 'x@example.com', contact: '+910000000000' }
  it('keeps five facts and drops the person', () => {
    expect(readPaymentEvent({ event: 'payment.captured', payload: { payment: { entity: payment } } })).toEqual({ kind: 'payment.captured', order: 'order_1', payment: 'pay_1', amount: 500, currency: 'INR' })
    expect(readPaymentEvent({ event: 'order.paid', payload: { payment: { entity: payment }, order: { entity: { id: 'order_1' } } } })).toMatchObject({ order: 'order_1', payment: 'pay_1' })
    for (const bad of [null, {}, [], 'x', { event: 'payment.captured', payload: { payment: { entity: { id: 1 } } } }]) expect(readPaymentEvent(bad)).toBeNull()
  })
})

describe('links on a test site', () => {
  afterEach(() => vi.unstubAllEnvs())
  it('use the address that really opens, but never when live', () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('HOST_ALIASES', 'test-a.example=a.localhost')
    vi.stubEnv('VERCEL_ENV', 'preview')
    expect([originOf('a.localhost'), originOf('b.example')]).toEqual(['https://test-a.example', 'https://b.example'])
    vi.stubEnv('VERCEL_ENV', 'production')
    expect(originOf('a.localhost')).toBe('https://a.localhost')
  })
})

describe('Razorpay keys', () => {
  afterEach(() => vi.unstubAllEnvs())
  const keys = (id: string) => { vi.stubEnv('RAZORPAY_KEY_ID', id); vi.stubEnv('RAZORPAY_KEY_SECRET', 's'); vi.stubEnv('RAZORPAY_WEBHOOK_SECRET', 'hook') }
  it('are refused when live, until somebody says so', () => {
    keys('rzp_live_x')
    expect(paymentProvider()).toBeNull()
    vi.stubEnv('RAZORPAY_LIVE', 'yes')
    expect(paymentProvider()?.testMode).toBe(false)
  })
  it('accept only a message signed for exactly these bytes', () => {
    keys('rzp_test_x')
    const provider = paymentProvider()!
    const sign = (body: string, secret = 'hook') => createHmac('sha256', secret).update(body).digest('hex')
    expect(provider.signed('{"a":1}', sign('{"a":1}'))).toBe(true)
    for (const s of [sign('{"a": 1}'), sign('{"a":1}', 's'), '', null]) expect(provider.signed('{"a":1}', s)).toBe(false)
  })
})

describe('download', () => {
  it('cannot smuggle a formula into a spreadsheet, and keeps phone numbers', () => {
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`)
    for (const bad of ['@SUM(1)', '+1+cmd', '-2+3']) expect(csvCell(bad)).toBe(`'${bad}`)
    expect(['+919000000011', '-5', 'a,b', null, 0].map(csvCell)).toEqual(['+919000000011', '-5', '"a,b"', '', '0'])
    expect(csvFile(['a', 'b'], [{ a: 'नाम', b: 'x\ny' }])).toBe('\ufeffa,b\r\nनाम,"x\ny"\r\n')
  })
  it('is a ZIP file that an ordinary tool accepts', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'zip-'))
    async function* files() {
      yield { name: 'plots.csv', body: Buffer.from('ek,do\r\n') }
      yield { name: 'photos/नमूना.bin', body: Buffer.alloc(70_000, 7) }
      yield { name: 'empty.txt', body: Buffer.alloc(0) }
    }
    const parts: Uint8Array[] = []
    for await (const part of zip(files(), new Date('2026-12-26T10:20:30Z'))) parts.push(part)
    const file = join(dir, 'x.zip')
    writeFileSync(file, Buffer.concat(parts))
    const out = execFileSync('python3', ['-I', '-c', 'import sys,zipfile,json;z=zipfile.ZipFile(sys.argv[1]);print(json.dumps([z.testzip(),[[i.filename,i.file_size,i.date_time] for i in z.infolist()]]))', file], { encoding: 'utf8' })
    rmSync(dir, { recursive: true })
    expect(JSON.parse(out)).toEqual([null, [['plots.csv', 7, [2026, 12, 26, 10, 20, 30]], ['photos/नमूना.bin', 70000, [2026, 12, 26, 10, 20, 30]], ['empty.txt', 0, [2026, 12, 26, 10, 20, 30]]]])
  })
})
