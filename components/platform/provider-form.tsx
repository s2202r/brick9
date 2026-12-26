'use client'
import { useState } from 'react'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { Field, SelectField } from '@/components/forms/field'
import { useT } from '@/lib/i18n/client'
import type { MessageKey } from '@/lib/i18n'
import { EMAIL_PROVIDERS, SMS_PROVIDERS } from '@/lib/domain/providers'
import { saveProvider } from '@/lib/server/integration-actions'

const NAMES: Record<string, string> = { whatsapp: 'WhatsApp', msg91: 'MSG91', fast2sms: 'Fast2SMS', brevo: 'Brevo', resend: 'Resend' }
type Shown = { name: string; secret?: boolean; optional?: boolean; pattern?: string; type?: string }

/** The boxes change with the provider. A saved key is never sent here, only its last characters. */
export function ProviderForm({ kind, provider: saved, config, hints }: { kind: 'sms' | 'email'; provider?: string; config: Record<string, string>; hints: Record<string, string> }) {
  const t = useT()
  const table: Record<string, { fields: Shown[] }> = kind === 'sms' ? SMS_PROVIDERS : EMAIL_PROVIDERS
  const [provider, setProvider] = useState(saved ?? Object.keys(table)[0]!)
  const same = provider === saved
  return (
    <ActionForm action={saveProvider} className="space-y-4">
      <input type="hidden" name="kind" value={kind} />
      <SelectField label={t('provider.which')} name="provider" value={provider} onChange={(e) => setProvider(e.target.value)} hint={t(`provider.about.${provider}` as MessageKey)}>
        {Object.keys(table).map((p) => <option key={p} value={p}>{NAMES[p]}</option>)}
      </SelectField>
      {table[provider]!.fields.map((f) => f.secret
        ? <SecretField key={provider + f.name} name={f.name} label={t('provider.key')} hint={same ? hints[f.name] : undefined} />
        : <Field key={provider + f.name} label={t(`provider.field.${kind}.${f.name}` as MessageKey) + (f.optional ? ` (${t('common.optional')})` : '')} name={f.name} type={f.type ?? 'text'} pattern={f.pattern} required={!f.optional} maxLength={100} autoComplete="off" autoCapitalize="off" spellCheck={false}
            defaultValue={same ? config[f.name] : provider === 'whatsapp' && f.name === 'lang' ? 'en' : undefined} />)}
      <SubmitButton block size="lg">{t('common.save')}</SubmitButton>
    </ActionForm>
  )
}

/** `hint` is undefined while no key is saved. */
export function SecretField({ name, label, hint }: { name: string; label: string; hint?: string }) {
  const t = useT()
  const has = hint !== undefined
  return <Field label={label} name={name} type="password" autoComplete="new-password" spellCheck={false} required={!has} maxLength={1000} placeholder={has ? `•••••••• ${hint}` : undefined} hint={t(has ? 'provider.keyKept' : 'provider.keySafe')} />
}
