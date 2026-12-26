import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { Field } from '@/components/forms/field'
import { CopyText } from '@/components/ui/copy-text'
import { Chip, type Tone } from '@/components/ui/chip'
import { PageTitle, PermissionDenied } from '@/components/ui/states'
import type { DnsRecord, DomainStatus } from '@/lib/domain/domains'
import { showDateTime } from '@/lib/domain/time'
import { staffPage } from '@/lib/server/access'
import { checkDomain, connectDomain, makePrimary, removeDomain } from '@/lib/server/domain-actions'
import { hostingReady } from '@/lib/server/hosting'
import { getT, pageTitle } from '@/lib/server/lang'
import { getSite } from '@/lib/server/site'
import { timeZoneOf } from '@/lib/server/time'

export const generateMetadata = pageTitle('nav.domain')

const tones: Record<DomainStatus, Tone> = { waiting_dns: 'warning', verified: 'accent', live: 'success', error: 'danger' }

export default async function Domains({ params }: { params: Promise<{ site: string }> }) {
  const t = await getT()
  const site = await getSite((await params).site)
  const staff = await staffPage(site, ['owner'])
  if (!staff) return <PermissionDenied />
  const { data, error } = await staff.db.from('tenant_domains').select('hostname, kind, status, is_primary, error_code, records, checked_at').eq('tenant_id', site.tenantId).order('is_primary', { ascending: false }).order('created_at')
  if (error) throw new Error(error.message)
  const zone = await timeZoneOf(site.tenantId)
  const ready = await hostingReady()
  const own = data.filter((d) => d.kind === 'custom')
  return (
    <>
      <PageTitle title={t('nav.domain')} help={t('domain.help')} />
      {!ready && <p role="status" className="card mb-5 rounded-lg px-5 py-4">{t('domain.notSetUp')}{site.primaryHost && <a href={`https://${site.primaryHost}`} className="tnum mt-1 flex min-h-11 items-center text-lg font-bold break-all text-accent-text underline underline-offset-4">{site.primaryHost}</a>}</p>}
      <ul className="space-y-4">
        {own.map((d) => {
          const records = d.records as unknown as DnsRecord[]
          const hidden = <input type="hidden" name="host" value={d.hostname} />
          return (
            <li key={d.hostname} className="card p-4">
              <div className="flex flex-wrap items-center gap-2"><h2 className="mr-auto text-lg font-bold break-all">{d.hostname}</h2>{d.is_primary && <Chip>{t('domain.main')}</Chip>}<Chip tone={tones[d.status]}>{t(`domain.status.${d.status}`)}</Chip></div>
              {d.error_code && <p className="mt-2 font-medium text-danger">{t('domain.dnsChanged')}</p>}
              {d.status === 'verified' && <p className="mt-2 text-ink-soft">{t('domain.almost')}</p>}
              {(d.status === 'waiting_dns' || d.error_code) && records.length > 0 && (
                <>
                  <p className="mt-2 text-ink-soft">{t('domain.steps')}</p>
                  <ol className="mt-3 space-y-3">
                    {records.map((r) => (
                      <li key={r.type + r.name + r.value} className="rounded-md bg-sunken p-3">
                        <dl className="grid grid-cols-[auto_1fr_auto] items-center gap-x-4 gap-y-1">
                          <dt className="text-ink-soft">{t('domain.type')}</dt><dd className="col-span-2 font-semibold">{r.type}</dd>
                          <dt className="text-ink-soft">{t('domain.name')}</dt><dd className="font-semibold break-all">{r.name}</dd><CopyText text={r.name} />
                          <dt className="text-ink-soft">{t('domain.value')}</dt><dd className="font-semibold break-all">{r.value}</dd><CopyText text={r.value} />
                        </dl>
                      </li>
                    ))}
                  </ol>
                </>
              )}
              {d.checked_at && <p className="tnum mt-3 text-base text-ink-soft">{t('domain.checked', { time: showDateTime(d.checked_at, zone, t.lang) })}</p>}
              <div className="mt-3 flex flex-wrap gap-2">
                {ready && <ActionForm action={checkDomain}>{hidden}<SubmitButton size="sm" variant={d.status === 'live' ? 'secondary' : 'primary'}>{t('domain.check')}</SubmitButton></ActionForm>}
                {d.status === 'live' && !d.is_primary && <ActionForm action={makePrimary}>{hidden}<SubmitButton size="sm" variant="secondary">{t('domain.makeMain')}</SubmitButton></ActionForm>}
                {ready && (!d.is_primary || d.status !== 'live') && <ActionForm action={removeDomain} confirm={t('domain.removeAsk', { host: d.hostname })}>{hidden}<SubmitButton size="sm" variant="danger">{t('common.remove')}</SubmitButton></ActionForm>}
              </div>
            </li>
          )
        })}
      </ul>
      {ready && (
        <section className="mt-8">
          <h2 className="text-xl font-bold">{t('domain.connect')}</h2>
          <ActionForm action={connectDomain} resetOnSuccess className="mt-3 space-y-4">
            <Field label={t('domain.address')} name="host" required maxLength={253} autoCapitalize="none" autoComplete="off" spellCheck={false} placeholder="www.example.in" hint={t('domain.addressHelp')} />
            <SubmitButton block size="lg">{t('domain.connect')}</SubmitButton>
          </ActionForm>
        </section>
      )}
      {data.filter((d) => d.kind === 'preview').map((d) => <p key={d.hostname} className="mt-6 text-ink-soft">{t('domain.preview', { host: d.hostname })}</p>)}
    </>
  )
}
