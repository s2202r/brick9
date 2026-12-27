import Link from 'next/link'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { Field } from '@/components/forms/field'
import { Chip, type Tone } from '@/components/ui/chip'
import { DnsRecords } from '@/components/ui/dns-records'
import { PageTitle } from '@/components/ui/states'
import type { DnsRecord, DomainStatus } from '@/lib/domain/domains'
import { showDateTime } from '@/lib/domain/time'
import { adminDb } from '@/lib/server/admin-reads'
import { platformHost } from '@/lib/server/env'
import { hostingReady } from '@/lib/server/hosting'
import { getT, pageTitle } from '@/lib/server/lang'
import { platformName } from '@/lib/server/platform'
import { checkPlatformDomain, connectPlatformDomain, makePlatformMain, removePlatformDomain, savePlatformName } from '@/lib/server/platform-address'

export const generateMetadata = pageTitle('admin.address')

const tones: Record<DomainStatus, Tone> = { waiting_dns: 'warning', verified: 'accent', live: 'success', error: 'danger' }

export default async function PlatformAddress() {
  const [t, db, ready, name] = [await getT(), await adminDb(), await hostingReady(), await platformName()]
  const { data, error } = await db.from('platform_domains').select('*').order('is_main', { ascending: false }).order('created_at')
  if (error) throw new Error(error.message)
  const main = data.find((d) => d.is_main)
  return (
    <>
      <PageTitle title={t('admin.address')} help={t('admin.addressHelp')} />
      <ActionForm action={savePlatformName} className="space-y-4">
        <Field label={t('admin.platformName')} name="name" required maxLength={60} autoComplete="off" defaultValue={name} hint={t('admin.platformNameHelp')} />
        <SubmitButton block size="lg">{t('admin.saveName')}</SubmitButton>
      </ActionForm>

      <h2 className="mt-10 text-xl font-bold">{t('admin.webAddress')}</h2>
      <p className="mt-1 mb-4 max-w-[60ch] text-ink-soft">{t('admin.webAddressHelp')}</p>
      <ul className="space-y-4">
        {data.map((d) => {
          const records = d.records as unknown as DnsRecord[]
          const hidden = <input type="hidden" name="host" value={d.hostname} />
          return (
            <li key={d.hostname} className="card p-4">
              <div className="flex flex-wrap items-center gap-2"><h3 className="mr-auto text-lg font-bold break-all">{d.hostname}</h3>{d.is_main && <Chip>{t('domain.main')}</Chip>}<Chip tone={d.error_code ? 'danger' : tones[d.status]}>{t(`domain.status.${d.error_code ? 'error' : d.status}`)}</Chip></div>
              {d.error_code && <p className="mt-2 font-medium text-danger">{t('domain.dnsChanged')}</p>}
              {d.status === 'verified' && <p className="mt-2 text-ink-soft">{t('domain.almost')}</p>}
              {(d.status === 'waiting_dns' || d.error_code) && records.length > 0 && <DnsRecords records={records} />}
              {d.checked_at && <p className="tnum mt-3 text-base text-ink-soft">{t('domain.checked', { time: `${showDateTime(d.checked_at, 'UTC', 'en')} UTC` })}</p>}
              <div className="mt-3 flex flex-wrap gap-2">
                {d.status === 'live' && !d.error_code && !d.is_main && <ActionForm action={makePlatformMain} confirm={t('admin.mainAsk', { host: d.hostname })}>{hidden}<SubmitButton size="sm">{t('domain.makeMain')}</SubmitButton></ActionForm>}
                {ready && <ActionForm action={checkPlatformDomain}>{hidden}<SubmitButton size="sm" variant={d.status === 'live' ? 'secondary' : 'primary'}>{t('domain.check')}</SubmitButton></ActionForm>}
                {ready && <ActionForm action={removePlatformDomain} confirm={t('domain.removeAsk', { host: d.hostname })}>{hidden}<SubmitButton size="sm" variant="danger">{t('common.remove')}</SubmitButton></ActionForm>}
              </div>
            </li>
          )
        })}
        <li className="card p-4">
          <div className="flex flex-wrap items-center gap-2"><h3 className="mr-auto text-lg font-bold break-all">{platformHost()}</h3>{!main && <Chip>{t('domain.main')}</Chip>}<Chip tone="success">{t('domain.status.live')}</Chip></div>
          <p className="mt-2 text-ink-soft">{t('admin.firstAddress')}</p>
          {main && <ActionForm action={makePlatformMain} className="mt-3"><input type="hidden" name="host" value="" /><SubmitButton size="sm" variant="secondary">{t('domain.makeMain')}</SubmitButton></ActionForm>}
        </li>
      </ul>

      <h2 className="mt-8 text-xl font-bold">{t('domain.connect')}</h2>
      {ready ? (
        <ActionForm action={connectPlatformDomain} resetOnSuccess className="mt-3 space-y-4">
          <Field label={t('domain.address')} name="host" required maxLength={253} autoCapitalize="none" autoComplete="off" spellCheck={false} placeholder="www.example.in" hint={t('admin.domainHint')} />
          <SubmitButton block size="lg">{t('domain.connect')}</SubmitButton>
        </ActionForm>
      ) : <p className="mt-3 rounded-md bg-warning-soft px-4 py-3 font-medium text-warning">{t('admin.noHosting')} <Link href="/admin/integrations" className="underline underline-offset-4">{t('admin.integrations')}</Link></p>}
      <p className="mt-6 max-w-[60ch] text-ink-soft">{t('admin.brokerAddresses')}</p>
    </>
  )
}
