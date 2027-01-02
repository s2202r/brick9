import { Building2, Flag, Globe, Inbox, IndianRupee, KeyRound, Link2, MapPinned, MessageSquareText, Palette, ReceiptText, Ruler, Scale, Star, Wrench, type LucideIcon } from 'lucide-react'
import Link from 'next/link'
import { OwnLogin } from '@/components/away/own-login'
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
  const items: [LucideIcon, string, MessageKey, MessageKey, number | null][] = [
    [Building2, '/admin/tenants', 'admin.tenants', 'admin.tenantsHelp', null],
    [IndianRupee, '/admin/payments', 'admin.payments', 'admin.paymentsHelp', (events.count ?? 0) + (transfers.count ?? 0)],
    [ReceiptText, '/admin/credits', 'admin.credits', 'admin.creditsHelp', terms.open ? null : 1],
    [KeyRound, '/admin/integrations', 'admin.integrations', 'admin.integrationsHelp2', null],
    [Globe, '/admin/address', 'admin.address', 'admin.addressHelp', own.count],
    [Palette, '/admin/look', 'admin.look', 'admin.lookHelp', null],
    [Flag, '/admin/abuse', 'admin.reports', 'admin.reportsHelp', reports.count],
    [Star, '/admin/reviews', 'nav.reviews', 'admin.reviewsHelp', null],
    [Link2, '/admin/domains', 'admin.domains', 'admin.domainsHelp', domains.count],
    [Inbox, '/admin/area-requests', 'admin.requests', 'admin.requestsHelp2', areas.data!.length],
    [MapPinned, '/admin/locations', 'admin.locations', 'admin.locationsHelp2', null],
    [Wrench, '/admin/trades', 'admin.trades', 'admin.tradesHelp', null],
    [Ruler, '/admin/land-units', 'admin.units', 'admin.unitsHelp2', null],
    [Scale, '/admin/state-rules', 'admin.rules', 'admin.rulesHelp2', null],
    [MessageSquareText, '/admin/messages', 'admin.messages', 'admin.messagesHelp2', null],
  ]
  return (
    <>
      <PageTitle wide title={t('admin.title')} help={t('admin.trust')} />
      <p className="mb-5"><Chip tone={provider ? (provider.testMode ? 'warning' : 'success') : 'warning'}>{t(provider ? (provider.testMode ? 'admin.payTest' : 'admin.payLive') : 'admin.payOff')}</Chip></p>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {items.map(([Icon, href, label, help, n]) => (
          <li key={href}><Link href={href} className="card press flex h-full min-h-18 items-center gap-4 p-4 leading-snug"><span className="grid size-12 shrink-0 place-items-center rounded-md bg-accent-soft text-accent-text"><Icon className="size-6" aria-hidden /></span><span className="min-w-0 flex-1"><span className="block text-lg font-semibold">{t(label)}</span><span className="block text-ink-soft">{t(help)}</span></span>{!!n && <Chip tone="danger">{n}</Chip>}</Link></li>
        ))}
      </ul>
      <div className="mt-8"><OwnLogin /></div>
    </>
  )
}
