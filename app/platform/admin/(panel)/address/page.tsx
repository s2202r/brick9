import Link from 'next/link'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { Field } from '@/components/forms/field'
import { Chip, type Tone } from '@/components/ui/chip'
import { DnsRecords } from '@/components/ui/dns-records'
import { PageTitle } from '@/components/ui/states'
import type { DnsRecord, DomainStatus } from '@/lib/domain/domains'
import { bareName } from '@/lib/domain/host'
import { showDateTime } from '@/lib/domain/time'
import { adminDb } from '@/lib/server/admin-reads'
import { brokerPattern } from '@/lib/server/broker-address'
import { platformHost } from '@/lib/server/env'
import { hostingReady } from '@/lib/server/hosting'
import { getT, pageTitle } from '@/lib/server/lang'
import { platformName } from '@/lib/server/platform'
import { checkPlatformDomain, connectPlatformDomain, giveBrokerAddresses, makePlatformMain, removePlatformDomain, savePlatformName, stopBrokerAddresses } from '@/lib/server/platform-address'

export const generateMetadata = pageTitle('admin.address')

const tones: Record<DomainStatus, Tone> = { waiting_dns: 'warning', verified: 'accent', live: 'success', error: 'danger' }

export default async function PlatformAddress() {
  const [t, db, ready, name, pattern] = [await getT(), await adminDb(), await hostingReady(), await platformName(), await brokerPattern()]
  const { data, error } = await db.from('platform_domains').select('*').order('is_main', { ascending: false }).order('created_at')
  if (error) throw new Error(error.message)
  const main = data.find((d) => d.is_main)
  // example.in and www.example.in are one choice. Nothing can stand under a free vercel.app name.
  const own = data.filter((d) => d.status === 'live' && !d.hostname.endsWith('.vercel.app'))
  const bases = [...new Set(own.map((d) => bareName(d.hostname)))].map((base) => { const same = own.filter((d) => bareName(d.hostname) === base); return same.find((d) => d.for_brokers) ?? same.find((d) => d.broker_record) ?? same[0]! })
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

      <h2 className="mt-10 text-xl font-bold">{t('admin.brokerTitle')}</h2>
      <p className="mt-1 max-w-[60ch] text-ink-soft">{t('admin.brokerHelp')}</p>
      <div className="card mt-4 p-4"><p className="text-ink-soft">{t('admin.brokerNow')}</p><p className="text-lg font-bold break-all">{pattern.replace('*', t('admin.brokerName'))}</p></div>
      {bases.length === 0 && <p className="mt-4 rounded-md bg-sunken px-4 py-3">{t('admin.brokerFirst')}</p>}
      <ul className="mt-4 space-y-4">
        {bases.map((d) => {
          const hidden = <input type="hidden" name="host" value={d.hostname} />
          const line = d.broker_record as DnsRecord | null
          return (
            <li key={d.hostname} className="card p-4">
              <div className="flex flex-wrap items-center gap-2"><h3 className="mr-auto text-lg font-bold break-all">{t('admin.brokerName')}.{bareName(d.hostname)}</h3>{d.for_brokers && <Chip tone="success">{t('admin.brokerOn')}</Chip>}</div>
              {!d.for_brokers && line && <DnsRecords records={[line]} />}
              <div className="mt-3">
                {d.for_brokers ? <ActionForm action={stopBrokerAddresses}>{hidden}<SubmitButton size="sm" variant="secondary">{t('admin.brokerStop')}</SubmitButton></ActionForm>
                  : ready && <ActionForm action={giveBrokerAddresses}>{hidden}<SubmitButton size="sm">{t(line ? 'domain.check' : 'admin.brokerUse')}</SubmitButton></ActionForm>}
              </div>
            </li>
          )
        })}
      </ul>
    </>
  )
}
