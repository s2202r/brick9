/* How each provider wants a login code handed over, and how it says yes. No network and no secrets kept here, so every shape is tested. */
export type Config = Record<string, string>
export type Call = { url: string; headers: Record<string, string>; body: unknown }
type Field = { name: string; secret?: boolean; optional?: boolean; pattern?: string; type?: 'email' }
type Provider = { fields: Field[]; call: (to: string, code: string, c: Config) => Call; accepted: (body: Record<string, unknown>) => boolean }

const ID = '[A-Za-z0-9_\\-]{3,80}'
const KEY: Field = { name: 'key', secret: true }

/** Phones come as +919876543210. */
export const SMS_PROVIDERS = {
  msg91: {
    fields: [KEY, { name: 'template', pattern: ID }],
    call: (to, code, c) => ({ url: `https://control.msg91.com/api/v5/otp?${new URLSearchParams({ template_id: c.template!, mobile: to.slice(1), otp: code })}`, headers: { authkey: c.key! }, body: {} }),
    accepted: (b) => b.type === 'success',
  },
  fast2sms: {
    // Sender and template belong together. Without them the provider's own wording is used.
    fields: [KEY, { name: 'sender', optional: true, pattern: '[A-Za-z0-9]{3,10}' }, { name: 'template', optional: true, pattern: ID }],
    call: (to, code, c) => ({
      url: 'https://www.fast2sms.com/dev/bulkV2', headers: { authorization: c.key! },
      body: { ...(c.sender && c.template ? { route: 'dlt', sender_id: c.sender, message: c.template } : { route: 'otp' }), variables_values: code, numbers: to.replace(/^\+91/, '').replace('+', '') },
    }),
    accepted: (b) => b.return === true,
  },
  /** Codes on WhatsApp from the platform's own number. It uses the WhatsApp key saved beside it, and needs no operator registration. */
  whatsapp: {
    fields: [{ name: 'from', pattern: '\\d{5,30}' }, { name: 'template', pattern: '[a-z0-9_]{1,100}' }, { name: 'lang', pattern: '[a-z]{2}(_[A-Z]{2})?' }],
    call: (to, code, c) => ({
      url: `https://graph.facebook.com/${c.version || 'v25.0'}/${c.from}/messages`, headers: { Authorization: `Bearer ${c.key}` },
      body: {
        messaging_product: 'whatsapp', recipient_type: 'individual', to: to.slice(1), type: 'template',
        template: { name: c.template, language: { code: c.lang }, components: [
          { type: 'body', parameters: [{ type: 'text', text: code }] }, { type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: code }] },
        ] },
      },
    }),
    accepted: (b) => Array.isArray(b.messages) && b.messages.length > 0,
  },
} satisfies Record<string, Provider>
export type SmsProvider = keyof typeof SMS_PROVIDERS

export type Mail = { subject: string; html: string; text: string }
type MailProvider = { fields: Field[]; call: (to: string, mail: Mail, c: Config) => Call; accepted: (body: Record<string, unknown>) => boolean }
const FROM: Field[] = [KEY, { name: 'from', type: 'email' }, { name: 'name' }]
export const EMAIL_PROVIDERS = {
  brevo: {
    fields: FROM,
    call: (to, m, c) => ({ url: 'https://api.brevo.com/v3/smtp/email', headers: { 'api-key': c.key! }, body: { sender: { name: c.name, email: c.from }, to: [{ email: to }], subject: m.subject, htmlContent: m.html, textContent: m.text } }),
    accepted: (b) => typeof b.messageId === 'string',
  },
  resend: {
    fields: FROM,
    call: (to, m, c) => ({ url: 'https://api.resend.com/emails', headers: { Authorization: `Bearer ${c.key}` }, body: { from: `${c.name!.replace(/["<>\r\n]/g, '')} <${c.from}>`, to: [to], subject: m.subject, html: m.html, text: m.text } }),
    accepted: (b) => typeof b.id === 'string',
  },
} satisfies Record<string, MailProvider>
export type EmailProvider = keyof typeof EMAIL_PROVIDERS

/** The provider's own words for what went wrong, short and safe to show to the admin. */
export function reasonOf(body: Record<string, unknown> | null, status: number, secrets: string[]): string {
  const error = body?.error as { message?: unknown } | undefined
  const said = [body?.message, error?.message, body?.error].flat().find((x) => typeof x === 'string')
  let text = typeof said === 'string' ? said.replace(/\s+/g, ' ').slice(0, 200) : ''
  for (const s of secrets) if (s) text = text.replaceAll(s, '***')
  return text ? `${text} (${status})` : `HTTP ${status}`
}

/** A lower-case address with one @ and a dot after it, or null. */
export function normaliseEmail(input: string): string | null {
  const email = input.trim().toLowerCase()
  return email.length <= 254 && /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(email) ? email : null
}
