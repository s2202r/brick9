import Link from 'next/link'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { CheckField } from '@/components/forms/field'
import { Chip } from '@/components/ui/chip'
import { EmptyState, PageTitle, PermissionDenied } from '@/components/ui/states'
import { messageTone } from '@/components/visit/message-line'
import { showDateTime } from '@/lib/domain/time'
import type { MessageKey } from '@/lib/i18n'
import { staffPage } from '@/lib/server/access'
import { whatsappApp } from '@/lib/server/integrations'
import { getT, pageTitle } from '@/lib/server/lang'
import { saveReminders, settleMessage } from '@/lib/server/message-actions'
import { getSite } from '@/lib/server/site'
import { timeZoneOf } from '@/lib/server/time'

export const generateMetadata = pageTitle('nav.messages')

export default async function Messages({ params }: { params: Promise<{ site: string }> }) {
  const t = await getT()
  const site = await getSite((await params).site)
  const staff = await staffPage(site, ['owner', 'manager'])
  if (!staff) return <PermissionDenied />
  const log = () => staff.db.from('message_outbox').select('id, kind, status, error_code, lead_id, visit_id, created_at, updated_at, leads(name)').eq('tenant_id', site.tenantId).eq('channel', 'whatsapp').order('created_at', { ascending: false }).limit(50)
  const [number, settings, trouble, recent, zone] = await Promise.all([
    staff.db.from('tenant_whatsapp').select('display_phone, is_active').eq('tenant_id', site.tenantId).maybeSingle(),
    staff.db.from('tenant_settings').select('buyer_reminders').eq('tenant_id', site.tenantId).single(),
    log().in('status', ['failed', 'unsure']).is('handled_at', null),
    log(), timeZoneOf(site.tenantId),
  ])
  const failed = number.error ?? settings.error ?? trouble.error ?? recent.error
  if (failed) throw new Error(failed.message)
  const on = number.data?.is_active && (await whatsappApp()) !== null
  const name = (m: { kind: string }) => t(`message.${m.kind}` as MessageKey)
  // Numbers WhatsApp gives with a refusal mean nothing to people, except these.
  const why = (code: string | null) => t(code === '131026' ? 'messages.why.noWhatsapp' : code === '131047' || code === '131049' || code === '131050' ? 'messages.why.notNow' : 'messages.why.other')
  return (
    <>
      <PageTitle title={t('nav.messages')} help={t('messages.help')} />
      <section className="card p-5">
        <p className="flex flex-wrap items-center justify-between gap-2 text-lg font-semibold">{on ? <span className="tnum">{number.data!.display_phone}</span> : t('messages.notConnected')}<Chip tone={on ? 'success' : 'neutral'}>{t(on ? 'messages.connected' : 'messages.isOff')}</Chip></p>
        {!on && <p className="mt-1 text-ink-soft">{t('messages.notConnectedHelp')}</p>}
        {staff.membership.role === 'owner' && (
          <ActionForm action={saveReminders} className="mt-4 border-t border-line pt-3">
            <CheckField name="reminders" label={t('messages.reminders')} defaultChecked={settings.data!.buyer_reminders} />
            <p className="mb-3 text-ink-soft">{t('messages.remindersHelp')}</p>
            <SubmitButton variant="secondary">{t('common.save')}</SubmitButton>
          </ActionForm>
        )}
      </section>

      {trouble.data!.length > 0 && (
        <section className="mt-8">
          <h2 className="text-xl font-bold">{t('messages.look')}</h2>
          <ul className="mt-3 space-y-3">
            {trouble.data!.map((m) => {
              const label = `${name(m)}, ${m.leads?.name ?? ''}`
              const form = (again: boolean) => (
                <ActionForm action={settleMessage} confirm={again && m.status === 'unsure' ? t('messages.againConfirm') : undefined}>
                  <input type="hidden" name="message" value={m.id} /><input type="hidden" name="again" value={again ? '1' : '0'} />
                  <SubmitButton size="sm" variant={again ? 'secondary' : 'quiet'} aria-label={`${t(again ? 'messages.again' : 'messages.leave')}: ${label}`}>{t(again ? 'messages.again' : 'messages.leave')}</SubmitButton>
                </ActionForm>
              )
              return (
                <li key={m.id} className="card p-5">
                  <p className="flex items-start justify-between gap-3 text-lg leading-snug font-semibold"><Link className="underline decoration-line-strong underline-offset-4" href={`/app/visits/${m.visit_id}`}>{m.leads?.name}: {name(m)}</Link><Chip tone={messageTone(m.status)}>{t(`message.is.${m.status}` as MessageKey)}</Chip></p>
                  <p className="mt-1">{m.status === 'unsure' ? t('messages.unsureHelp') : why(m.error_code)}</p>
                  <div className="mt-3 flex flex-wrap gap-2">{form(true)}{form(false)}</div>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <section className="mt-8">
        <h2 className="mb-3 text-xl font-bold">{t('messages.recent')}</h2>
        {recent.data!.length === 0 ? <EmptyState title={t('messages.none')} help={t('messages.noneHelp')} /> : (
          <ul className="panel">
            {recent.data!.map((m) => <li key={m.id} className="flex items-center justify-between gap-3 py-3 leading-snug"><span className="min-w-0"><span className="block font-semibold">{m.leads?.name}</span><span className="tnum block text-ink-soft">{name(m)} · {showDateTime(m.updated_at, zone, t.lang)}</span></span><Chip tone={messageTone(m.status)}>{t(`message.is.${m.status}` as MessageKey)}</Chip></li>)}
          </ul>
        )}
      </section>
    </>
  )
}
