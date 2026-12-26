import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { parseLatLng } from '@/lib/domain/leads'
import { daysUntil, fromLocal, localDate, localDateTime } from '@/lib/domain/time'
import { cleanDocument, cleanPhoto } from '@/lib/server/images'

import { bpsToPercent, percentToBps, showTime, VISIT_STATUSES, visitCanMove } from '@/lib/domain/visits'

const IST = 'Asia/Kolkata'

describe('time', () => {
  it('reads a clock time in the tenant\'s zone', () => {
    expect(fromLocal('2026-01-05T10:30', IST)?.toISOString()).toBe('2026-01-05T05:00:00.000Z')
    expect(localDateTime(new Date('2026-01-05T05:00:00Z'), IST)).toBe('2026-01-05T10:30')
  })
  it('knows the local date after midnight', () => expect(localDate(new Date('2026-01-04T19:00:00Z'), IST)).toBe('2026-01-05'))
  it('follows a clock change', () => expect(fromLocal('2026-07-01T09:00', 'Europe/London')?.toISOString()).toBe('2026-07-01T08:00:00.000Z'))
  it('refuses nonsense', () => { expect(fromLocal('2026-13-40T10:00', IST)).toBeNull(); expect(fromLocal('soon', IST)).toBeNull() })
  it('counts days left', () => expect(daysUntil('2026-01-07T00:00:00Z', new Date('2026-01-05T12:00:00Z'))).toBe(2))
})

describe('pasted map points', () => {
  it('reads the usual shapes', () => {
    expect(parseLatLng(' 12.5, 77.25 ')).toEqual({ lat: 12.5, lng: 77.25 })
    expect(parseLatLng('12.5 77.25')).toEqual({ lat: 12.5, lng: 77.25 })
  })
  it('refuses the rest', () => { for (const x of ['', '12.5', '95, 10', '12, 190', 'https://maps.example/x']) expect(parseLatLng(x)).toBeNull() })
})

describe('uploads', () => {
  const picture = () => sharp({ create: { width: 3000, height: 1500, channels: 3, background: '#557755' } }).jpeg()
  const file = (body: Buffer, name: string) => new File([new Uint8Array(body)], name)
  it('removes the GPS position and shrinks the photo', async () => {
    const original = await picture().withExif({ IFD3: { GPSLatitude: '12/1 30/1 0/1', GPSLatitudeRef: 'N' } }).toBuffer()
    expect((await sharp(original).metadata()).exif?.length).toBeGreaterThan(0)
    const cleaned = (await cleanPhoto(file(original, 'a.jpg')))!
    const after = await sharp(cleaned).metadata()
    expect([after.format, after.width, after.exif, after.xmp, after.iptc]).toEqual(['webp', 2000, undefined, undefined, undefined])
  })
  it('goes by content, not by name', async () => {
    expect(await cleanPhoto(file(Buffer.from('<script>'), 'a.jpg'))).toBeNull()
    expect(await cleanDocument(file(Buffer.from('MZ program'), 'a.pdf'))).toBeNull()
    expect((await cleanDocument(file(Buffer.from('%PDF-1.7 x'), 'a.exe')))?.ext).toBe('pdf')
  })
})

describe('visits', () => {
  // The same list as in supabase/tests/04_phase2.test.sql, which checks the database's own copy.
  const both = ['requested>awaiting_buyer', 'requested>confirmed', 'requested>cancelled', 'awaiting_buyer>confirmed', 'awaiting_buyer>requested', 'awaiting_buyer>cancelled',
    'confirmed>started', 'confirmed>requested', 'confirmed>cancelled', 'confirmed>no_show', 'started>no_show', 'started>cancelled', 'checked_in>completed']
  for (const [mode, extra] of [['on_site', 'started>checked_in'], ['video', 'started>completed']] as const) {
    it(`allows exactly the listed moves: ${mode}`, () => {
      const allowed = VISIT_STATUSES.flatMap((a) => VISIT_STATUSES.filter((b) => visitCanMove(a, b, mode)).map((b) => `${a}>${b}`))
      expect(allowed.sort()).toEqual([...both, extra].sort())
    })
  }
  it('shows clock times', () => expect(['00:05:00', '12:00:00', '16:30:00'].map(showTime)).toEqual(['12:05 am', '12:00 pm', '4:30 pm']))
  it('keeps percentages exact', () => { for (const p of [0, 0.29, 1.15, 33.33, 100]) expect(bpsToPercent(percentToBps(p))).toBe(String(p)) })
})
