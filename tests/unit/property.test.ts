import { describe, expect, it } from 'vitest'
import { fromRow, inGroup, priceText, traits, whatText } from '@/lib/domain/property'
import { EMAIL_PROVIDERS, normaliseEmail, reasonOf, SMS_PROVIDERS } from '@/lib/domain/providers'
import { papersFor, PROPERTY_TYPES } from '@/lib/domain/types'
import { translator } from '@/lib/i18n'
import en from '@/messages/en.json'

const t = translator(en, 'en')
const unit = { name_en: 'sq ft', name_hi: '' }
const row = (o: Partial<Parameters<typeof fromRow>[0]>) => fromRow({ property_type: 'plot', name: null, bedrooms: null, price_paise: null, price_to_paise: null, ...o } as Parameters<typeof fromRow>[0])

describe('what a property is called and costs', () => {
  it('reads like a person would say it', () => {
    expect(whatText({ ...row({ property_type: 'villa', bedrooms: 4 }), size: 2400, unit }, t)).toBe('4 BHK Villa, 2,400 sq ft')
    expect(whatText({ ...row({}), size: 1200, unit }, t)).toBe('1,200 sq ft plot')
    expect(whatText({ ...row({ property_type: 'project', name: 'Test Greens' }), size: 1, unit }, t)).toContain('Test Greens')
  })
  it('never makes up a price', () => {
    expect(priceText(row({ property_type: 'project' }), t)).toBe('Ask for price')
    expect(priceText(row({ property_type: 'project', price_paise: 420_000_000 }), t)).toBe('From ₹42 lakh')
    expect(priceText(row({ property_type: 'villa', price_paise: 1_650_000_000 }), t)).toBe('₹1.65 crore')
  })
  it('puts every kind in one group and asks for papers', () => {
    for (const type of PROPERTY_TYPES) {
      expect((['plots', 'homes', 'flats', 'shops', 'warehouses', 'projects'] as const).filter((g) => inGroup({ type, unitTypes: [] }, g)), type).toHaveLength(1)
      expect(papersFor(type), type).toContain('title')
      if (traits(type).built) expect(papersFor(type), type).toContain('building_approval')
    }
  })
})

describe('providers', () => {
  it('hands each one the code in its own way', () => {
    const msg = SMS_PROVIDERS.msg91.call('+919820000001', '123456', { key: 'k', template: 'x' })
    expect([msg.url, msg.headers.authkey]).toEqual(['https://control.msg91.com/api/v5/otp?template_id=x&mobile=919820000001&otp=123456', 'k'])
    expect(SMS_PROVIDERS.fast2sms.call('+919820000001', '123456', { key: 'k' }).body).toEqual({ route: 'otp', variables_values: '123456', numbers: '9820000001' })
    expect(SMS_PROVIDERS.fast2sms.call('+919820000001', '123456', { key: 'k', sender: 'ABC', template: '1' }).body).toMatchObject({ route: 'dlt', sender_id: 'ABC', message: '1' })
    expect(EMAIL_PROVIDERS.resend.call('a@b.in', { subject: 's', html: 'h', text: 't' }, { key: 'k', from: 'x@y.in', name: 'N"<a>' }).body).toMatchObject({ from: 'Na <x@y.in>' })
  })
  it('takes only a real yes, and hides the key in a refusal', () => {
    expect([SMS_PROVIDERS.msg91.accepted({ type: 'error' }), SMS_PROVIDERS.fast2sms.accepted({ return: false }), EMAIL_PROVIDERS.brevo.accepted({})]).toEqual([false, false, false])
    expect(reasonOf({ message: 'Bad key abc123' }, 401, ['abc123'])).toBe('Bad key *** (401)')
    expect(reasonOf(null, 500, [])).toBe('HTTP 500')
  })
  it('reads email addresses', () => {
    expect([' Ab.C@Example.COM ', 'a@b', 'a b@c.in', 'a@b.in, c@d.in'].map(normaliseEmail)).toEqual(['ab.c@example.com', null, null, null])
  })
})
