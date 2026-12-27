import { ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { Chip } from '@/components/ui/chip'
import { PageTitle } from '@/components/ui/states'
import { adminDb } from '@/lib/server/admin-reads'
import { paymentProvider } from '@/lib/server/payments'
import { getT, pageTitle } from '@/lib/server/lang'
import { platformTerms } from '@/lib/server/public'
import type { MessageKey } from '@/lib/i18n'

export const generateMetadata = pageTitle('admin.title')

export default async function AdminHome() {
  const [t, db, terms] = [await getT(), await adminDb(), await platformTerms()]
  const [areas, domains, events, reports, transfers, own] = await Promise.all([
    db.rpc('pending_areas'),
    db.from('tenant_domains').select('id', { count: 'exact', head: true }).or('status.eq.error,error_code.not.is.null'),
    db.from('webhook_events').select('event_id', { count: 'exact', head: true }).is('handled_at', null),
    db.from('abuse_reports').select('id', { count: 'exact', head: true }).eq('status', 'open'),
    db.from('bank_transfers').select('id', { count: 'exact', head: true }).eq('status', 'waiting'),
    db.from('platform_domains').select('hostname', { count: 'exact', head: true }).not('error_code', 'is', null),
  ])
  const failed = areas.error ?? domains.error ?? events.error ?? reports.error ?? transfers.error ?? own.error
  if (failed) throw new Error(failed.message)
  const provider = paymentProvider()
  const items: [string, MessageKey, MessageKey, number | null][] = [
    ['/admin/tenants', 'admin.tenants', 'admin.tenantsHelp', null],
    ['/admin/payments', 'admin.payments', 'admin.paymentsHelp', (events.count ?? 0) + (transfers.count ?? 0)],
    ['/admin/credits', 'admin.credits', 'admin.creditsHelp', terms.open ? null : 1],
    ['/admin/integrations', 'admin.integrations', 'admin.integrationsHelp2', null],
    ['/admin/address', 'admin.address', 'admin.addressHelp', own.count],
    ['/admin/look', 'admin.look', 'admin.lookHelp', null],
    ['/admin/abuse', 'admin.reports', 'admin.reportsHelp', reports.count],
    ['/admin/domains', 'admin.domains', 'admin.domainsHelp', domains.count],
    ['/admin/area-requests', 'admin.requests', 'admin.requestsHelp2', areas.data!.length],
    ['/admin/locations', 'admin.locations', 'admin.locationsHelp2', null],
    ['/admin/land-units', 'admin.units', 'admin.unitsHelp2', null],
    ['/admin/state-rules', 'admin.rules', 'admin.rulesHelp2', null],
    ['/admin/messages', 'admin.messages', 'admin.messagesHelp2', null],
  ]
  return (
    <>
      <PageTitle title={t('admin.title')} help={t('admin.trust')} />
      <p className="mb-5"><Chip tone={provider ? (provider.testMode ? 'warning' : 'success') : 'warning'}>{t(provider ? (provider.testMode ? 'admin.payTest' : 'admin.payLive') : 'admin.payOff')}</Chip></p>
      <ul className="panel">
        {items.map(([href, label, help, n]) => (
          <li key={href}><Link href={href} className="flex min-h-16 items-center gap-4 py-3 leading-snug"><span className="min-w-0 flex-1"><span className="block text-lg font-semibold">{t(label)}</span><span className="block text-ink-soft">{t(help)}</span></span>{!!n && <Chip tone="danger">{n}</Chip>}<ChevronRight className="shrink-0 text-ink-soft" aria-hidden /></Link></li>
        ))}
      </ul>
    </>
  )
}
