import 'server-only'
import { isLive, platformName } from './env'
import { t } from '@/lib/i18n'

export interface OtpProvider {
  /** Resolves only when the provider has accepted the message. */
  sendCode(phone: string, code: string): Promise<void>
}

const consoleProvider: OtpProvider = {
  async sendCode(phone, code) {
    if (isLive()) throw new Error('The console SMS provider is refused in production')
    console.info(`[dev otp] ${phone}: ${t('otp.message', { platform: platformName(), code })}`)
  },
}

/** Phase 2 adds the real Indian SMS or WhatsApp provider here. */
export function otpProvider(): OtpProvider {
  const name = process.env.SMS_PROVIDER
  if (name === 'console') return consoleProvider
  throw new Error(`No OTP provider named "${name ?? ''}"`)
}
