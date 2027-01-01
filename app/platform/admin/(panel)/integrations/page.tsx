import Link from 'next/link'
import { z } from 'zod'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { Field } from '@/components/forms/field'
import { ProviderForm, SecretField } from '@/components/platform/provider-form'
import { Chip } from '@/components/ui/chip'
import { CopyText } from '@/components/ui/copy-text'
import { PageTitle } from '@/components/ui/states'
import { adminDb } from '@/lib/server/admin-reads'
import { originOf, platformHost } from '@/lib/server/env'
import { saveHosting, saveWhatsappApp, setProvider, testProvider } from '@/lib/server/integration-actions'
import { getT, pageTitle } from '@/lib/server/lang'
import type { Kind } from '@/lib/server/integrations'
import { serverIp } from '@/lib/server/env'

export const generateMetadata = pageTitle('admin.integrations')

const text = z.record(z.string(), z.string())

export default async function Integrations() {
  const [t, db] = [await getT(), await adminDb()]
  const { data, error } = await db.from('integrations').select('kind, provider, config, hints, is_active')
  if (error) throw new Error(error.message)
  const rows = new Map(data.map((r) => [r.kind as Kind, { ...r, config: text.parse(r.config), hints: text.parse(r.hints) }]))
  const [sms, email, whatsapp] = [rows.get('sms'), rows.get('email'), rows.get('whatsapp')]
  const hook = `${originOf(platformHost() ?? '')}/api/hooks/whatsapp`

  const head = (kind: Kind, title: string, help: string) => {
    const row = rows.get(kind)
    return (
      <div className="mb-5">
        <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl font-bold">{title}</h2><Chip tone={row?.is_active ? 'success' : 'warning'}>{t(row?.is_active ? 'admin.connected' : row ? 'admin.switchedOff' : 'admin.notConnected')}</Chip></div>
        <p className="mt-1 max-w-[60ch] text-ink-soft">{help}</p>
      </div>
    )
  }
  const foot = (kind: Kind, test: boolean) => {
    const row = rows.get(kind)
    return row && (
      <div className="mt-5 space-y-4 border-t border-line pt-5">
        {test && row.is_active && (
          <ActionForm action={testProvider} className="flex flex-wrap items-end gap-3">
            <input type="hidden" name="kind" value={kind} />
            <Field className="min-w-52 flex-1" label={t(kind === 'email' ? 'admin.testEmail' : 'admin.testPhone')} name="to" type={kind === 'email' ? 'email' : 'tel'} required autoComplete="off" />
            <SubmitButton variant="secondary">{t('admin.sendTest')}</SubmitButton>
          </ActionForm>
        )}
        <ActionForm action={setProvider} confirm={row.is_active ? t('admin.switchOffAsk') : undefined}>
          <input type="hidden" name="kind" value={kind} /><input type="hidden" name="on" value={row.is_active ? 'no' : 'yes'} />
          <SubmitButton variant="quiet" className="-ml-3">{t(row.is_active ? 'admin.switchOff' : 'admin.switchOn')}</SubmitButton>
        </ActionForm>
      </div>
    )
  }

  return (
    <>
      <PageTitle title={t('admin.integrations')} help={t('admin.integrationsHelp')} />
      <div className="space-y-6">
        <section className="card p-5 lg:p-7">
          {head('sms', t('admin.smsTitle'), t('admin.smsHelp'))}
          <ProviderForm key={JSON.stringify(sms ?? null)} kind="sms" provider={sms?.provider} config={sms?.config ?? {}} hints={sms?.hints ?? {}} />
          {foot('sms', true)}
        </section>
        <section className="card p-5 lg:p-7">
          {head('whatsapp', 'WhatsApp', t('admin.whatsappHelp'))}
          <ActionForm key={JSON.stringify(whatsapp ?? null)} action={saveWhatsappApp} className="space-y-4">
            <SecretField name="token" label={t('admin.waToken')} hint={whatsapp?.hints.token} />
            <SecretField name="app_secret" label={t('admin.waSecret')} hint={whatsapp?.hints.app_secret} />
            <SubmitButton block size="lg">{t('common.save')}</SubmitButton>
          </ActionForm>
          {whatsapp && (
            <div className="mt-5 rounded-md bg-sunken p-4">
              <p className="font-semibold">{t('admin.waWebhook')}</p>
              <p className="text-ink-soft">{t('admin.waWebhookHelp')}</p>
              <dl className="mt-3 space-y-3">
                {([[t('admin.waUrl'), hook], [t('admin.waVerify'), whatsapp.config.verify ?? '']] as const).map(([k, v]) => <div key={k}><dt className="text-base text-ink-soft">{k}</dt><dd className="flex items-center justify-between gap-3"><code className="min-w-0 break-all">{v}</code><CopyText text={v} /></dd></div>)}
              </dl>
              <Link href="/admin/messages" className="mt-2 inline-flex min-h-11 items-center font-semibold text-accent-text underline underline-offset-4">{t('admin.waNumbers')}</Link>
            </div>
          )}
          {foot('whatsapp', false)}
        </section>
        <section className="card p-5 lg:p-7">
          {head('email', t('admin.emailTitle'), t('admin.emailHelp'))}
          <ProviderForm key={JSON.stringify(email ?? null)} kind="email" provider={email?.provider} config={email?.config ?? {}} hints={email?.hints ?? {}} />
          {foot('email', true)}
        </section>
        {/* A server of our own needs no provider's key to connect domains. */}
        {!serverIp() && <section className="card p-5 lg:p-7">
          {head('hosting', t('admin.hostingTitle'), t('admin.hostingHelp'))}
          <ActionForm key={JSON.stringify(rows.get('hosting') ?? null)} action={saveHosting} className="space-y-4">
            <Field label={t('admin.hostingKey')} name="key" type="password" autoComplete="new-password" spellCheck={false} required maxLength={600} placeholder={rows.has('hosting') ? `•••••••• ${rows.get('hosting')!.hints.key ?? ''}` : undefined} hint={t('provider.keySafe')} />
            <SubmitButton block size="lg">{t('common.save')}</SubmitButton>
          </ActionForm>
          {foot('hosting', false)}
        </section>}
      </div>
    </>
  )
}
