import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { Field, SelectField } from '@/components/forms/field'
import { PageTitle, PermissionDenied } from '@/components/ui/states'
import { showDateTime } from '@/lib/domain/time'
import { staffPage } from '@/lib/server/access'
import { allowSupport, stopSupport } from '@/lib/server/account'
import { platformName } from '@/lib/server/platform'
import { getT, isMessageKey, pageTitle } from '@/lib/server/lang'
import { getSite } from '@/lib/server/site'
import { timeZoneOf } from '@/lib/server/time'

export const generateMetadata = pageTitle('nav.support')

export default async function SupportAccess({ params }: { params: Promise<{ site: string }> }) {
  const t = await getT()
  const site = await getSite((await params).site)
  const staff = await staffPage(site, ['owner'])
  if (!staff) return <PermissionDenied />
  const [grants, log, zone] = await Promise.all([
    staff.db.from('support_grants').select('id, reason, expires_at').eq('tenant_id', site.tenantId).is('revoked_at', null).gt('expires_at', new Date().toISOString()).order('expires_at', { ascending: false }).limit(1),
    staff.db.from('audit_log').select('id, action, created_at').eq('tenant_id', site.tenantId).eq('entity', 'support_grants').order('created_at', { ascending: false }).limit(50),
    timeZoneOf(site.tenantId),
  ])
  if (grants.error ?? log.error) throw new Error((grants.error ?? log.error)!.message)
  const open = grants.data![0]
  return (
    <>
      <PageTitle title={t('nav.support')} help={t('support.help', { platform: await platformName() })} />
      {open ? (
        <section className="card p-5">
          <p className="text-xl font-bold">{t('support.open', { time: showDateTime(open.expires_at, zone, t.lang) })}</p>
          <p className="mt-1 mb-4 text-ink-soft">{open.reason}</p>
          <ActionForm action={stopSupport}><SubmitButton block variant="danger">{t('support.stop')}</SubmitButton></ActionForm>
        </section>
      ) : (
        <ActionForm action={allowSupport} className="space-y-4">
          <SelectField label={t('support.howLong')} name="hours" defaultValue="24"><option value="1">{t('support.hour')}</option><option value="24">{t('support.day')}</option><option value="72">{t('support.days')}</option></SelectField>
          <Field label={t('support.why')} name="reason" required minLength={3} maxLength={300} hint={t('support.whyHelp')} />
          <SubmitButton block size="lg">{t('support.allow')}</SubmitButton>
        </ActionForm>
      )}
      <section className="mt-9">
        <h2 className="text-xl font-bold">{t('support.log')}</h2>
        {log.data!.length === 0 ? <p className="mt-2 text-ink-soft">{t('support.noLog')}</p> : (
          <ul className="mt-3 panel">
            {log.data!.map((l) => { const key = `support.did.${l.action}`; return <li key={l.id} className="flex flex-wrap justify-between gap-x-4 py-3"><span className="font-medium">{isMessageKey(key) ? t(key) : l.action}</span><span className="tnum text-ink-soft">{showDateTime(l.created_at, zone, t.lang)}</span></li> })}
          </ul>
        )}
      </section>
    </>
  )
}
