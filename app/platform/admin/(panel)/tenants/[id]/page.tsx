import { notFound } from 'next/navigation'
import { z } from 'zod'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { CheckField, Field } from '@/components/forms/field'
import { FormSheet } from '@/components/forms/form-sheet'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { PageTitle } from '@/components/ui/states'
import { DEALER_CHECKS } from '@/lib/domain/directory'
import { billRupees } from '@/lib/domain/credit-total'
import { showDate, showDateTime } from '@/lib/domain/time'
import { adminTenants, adminVerification } from '@/lib/server/admin-tenants'
import { adminDb } from '@/lib/server/admin-reads'
import { getT, pageTitle } from '@/lib/server/lang'
import { adjustCredits, setExempt, suspendTenant, verifyTenant } from '@/lib/server/platform-admin'

export const generateMetadata = pageTitle('admin.tenants')

const counts = z.record(z.string(), z.number())
const view = z.object({
  until: z.string(), reason: z.string(), leads: counts, visits: counts, team: counts, setup: z.object({ slots: z.number(), areas: z.number(), whatsapp: z.boolean() }),
  plots: z.array(z.object({ code: z.string(), status: z.string(), missing: z.array(z.string()), paidUntil: z.string().nullable(), photos: z.number() })),
  messages: z.array(z.object({ kind: z.string(), channel: z.string(), status: z.string(), error: z.string().nullable(), at: z.string() })),
})
const list = (c: Record<string, number>) => Object.entries(c).map(([k, n]) => `${k}: ${n}`).join(', ') || '0'
const when = (iso: string) => showDateTime(iso, 'UTC', 'en') + ' UTC'

export default async function Tenant({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ support?: string }> }) {
  const [t, { id }, { support }] = [await getT(), await params, await searchParams]
  const x = (await adminTenants()).find((a) => a.id === id)
  if (!x) notFound()
  const [db, v] = [await adminDb(), await adminVerification(id)]
  const ledger = await db.from('credit_ledger').select('id, kind, delta, note, created_at').eq('tenant_id', id).order('created_at', { ascending: false }).limit(20)
  if (ledger.error) throw new Error(ledger.error.message)
  // Looking is written into the owner's log, so it happens only when asked for.
  const looked = support !== undefined && x.supportUntil ? await db.rpc('support_view', { p_tenant: id }) : null
  if (looked?.error && looked.error.message !== 'no_support_access') throw new Error(looked.error.message)
  const s = looked?.data ? view.parse(looked.data) : null
  const tenant = <input type="hidden" name="tenant" value={id} />
  return (
    <>
      <PageTitle title={x.name} help={<span className="flex flex-wrap items-center gap-2 break-all">{x.host}<Chip tone={x.status === 'active' ? 'success' : x.status === 'suspended' ? 'danger' : 'warning'}>{t(`admin.status.${x.status}`)}</Chip></span>} />
      <p className="mb-5">{[t(`business.${x.role ?? 'none'}`), ...x.trades].join(' · ')}</p>
      {x.status === 'suspended' && <p className="mb-5 rounded-md bg-danger-soft px-4 py-3 font-medium text-danger">{x.reason}</p>}
      <dl className="tnum card grid grid-cols-2 gap-4 p-5 sm:grid-cols-4">
        {([[t('admin.live'), x.live], [t('admin.plots'), x.plots], [t('admin.leads'), x.leads], [t('admin.careReports'), x.care], [t('admin.team'), x.team], [t('admin.creditsLeft'), x.exempt ? '–' : x.credits], [t('admin.paid'), billRupees(x.paidPaise)], [t('admin.openReports'), x.reports], [t('admin.since'), showDate(x.since.slice(0, 10), 'en')]] as const).map(([k, v]) => <div key={k}><dt className="text-base text-ink-soft">{k}</dt><dd className="text-lg font-semibold">{v}</dd></div>)}
      </dl>

      <section className="mt-8 flex flex-wrap gap-3">
        <FormSheet title={t('admin.adjust')} trigger={<Button variant="secondary">{t('admin.adjust')}</Button>} action={adjustCredits} submit={t('common.save')}>
          {tenant}<Field label={t('admin.delta')} name="delta" type="number" required min={-1000} max={1000} hint={t('admin.deltaHelp')} /><Field label={t('admin.reason')} name="reason" required minLength={3} maxLength={200} />
        </FormSheet>
        <ActionForm action={setExempt} confirm={t(x.exempt ? 'admin.billAsk' : 'admin.exemptAsk')}>{tenant}<input type="hidden" name="exempt" value={x.exempt ? 'no' : 'yes'} /><SubmitButton variant="secondary">{t(x.exempt ? 'admin.startBilling' : 'admin.stopBilling')}</SubmitButton></ActionForm>
        {x.status === 'suspended'
          ? <ActionForm action={suspendTenant} confirm={t('admin.liftAsk')}>{tenant}<SubmitButton>{t('admin.lift')}</SubmitButton></ActionForm>
          : <FormSheet title={t('admin.suspend')} trigger={<Button variant="danger">{t('admin.suspend')}</Button>} action={suspendTenant} submit={t('admin.suspend')}>{tenant}<input type="hidden" name="suspend" value="yes" /><p>{t('admin.suspendHelp')}</p><Field label={t('admin.reason')} name="reason" required minLength={3} maxLength={200} hint={t('admin.reasonHelp')} /></FormSheet>}
      </section>

      <section className="mt-9">
        <h2 className="text-xl font-bold">{t('admin.verifyTitle')}</h2>
        <p className="mt-1 mb-3 text-ink-soft">{t(v.listed ? 'admin.verifyListed' : 'admin.verifyHidden')}</p>
        <div className="flex flex-wrap items-center gap-3">
          {v.on && v.checks.length > 0 ? <><Chip tone="success">{t('dealers.verified')}</Chip><span>{showDate(v.on, 'en')}: {v.checks.map((c) => t(`dealers.check.${c}`)).join(', ')}</span></> : <Chip>{t('admin.verifyNone')}</Chip>}
          <FormSheet title={t('admin.verify')} trigger={<Button variant="secondary">{t('admin.verify')}</Button>} action={verifyTenant} submit={t('common.save')}>
            {tenant}<p>{t('admin.verifyHelp')}</p>
            <dl className="card space-y-2 p-4">{([[t('admin.verifyLegal'), v.legalName || '–'], [t('admin.verifyAddress'), v.address || '–'], [t('admin.verifyRera'), v.rera.map((r) => `${r.number} (${r.state}${r.until ? `, ${showDate(r.until, 'en')}` : ''})`).join(', ') || '–']] as const).map(([k, x]) => <div key={k}><dt className="text-base text-ink-soft">{k}</dt><dd className="font-medium break-words">{x}</dd></div>)}</dl>
            <p className="text-ink-soft">{t('admin.verifyCheck')}</p>
            {DEALER_CHECKS.map((c) => <CheckField key={c} label={t(`dealers.check.${c}`)} name="checks" value={c} defaultChecked={v.checks.includes(c)} />)}
            <p className="text-ink-soft">{t('admin.verifyAgain')}</p>
          </FormSheet>
        </div>
      </section>

      <section className="mt-9">
        <h2 className="text-xl font-bold">{t('admin.support')}</h2>
        {!x.supportUntil ? <p className="mt-1 text-ink-soft">{t('admin.supportShut')}</p> : !s ? (
          <><p className="mt-1 mb-3">{t('admin.supportOpen', { time: when(x.supportUntil) })}</p><Button asChild variant="secondary"><a href="?support">{t('admin.supportLook')}</a></Button></>
        ) : (
          <div className="mt-3 space-y-5">
            <p className="text-ink-soft">{s.reason} · {when(s.until)}</p>
            <dl className="card space-y-2 p-4">{([[t('admin.leads'), list(s.leads)], [t('admin.visits'), list(s.visits)], [t('admin.team'), list(s.team)], [t('admin.setup'), `slots: ${s.setup.slots}, areas: ${s.setup.areas}, whatsapp: ${s.setup.whatsapp}`]] as const).map(([k, v]) => <div key={k}><dt className="text-base text-ink-soft">{k}</dt><dd className="font-medium">{v}</dd></div>)}</dl>
            <ul className="panel">{s.plots.map((p) => <li key={p.code} className="py-3 leading-snug"><span className="font-semibold">{p.code.toUpperCase()} · {p.status}</span><span className="block text-ink-soft">{p.missing.length > 0 ? t('admin.missing', { list: p.missing.join(', ') }) : t('admin.complete')} · {t('admin.photos', { n: p.photos })}{p.paidUntil && ` · ${t('admin.until', { time: when(p.paidUntil) })}`}</span></li>)}</ul>
            {s.messages.length > 0 && <ul className="panel">{s.messages.map((m, i) => <li key={i} className="py-3 leading-snug"><span className="font-semibold">{m.channel} · {m.kind} · {m.status}</span><span className="tnum block text-ink-soft">{m.error} · {when(m.at)}</span></li>)}</ul>}
          </div>
        )}
      </section>

      <section className="mt-9">
        <h2 className="text-xl font-bold">{t('admin.ledger')}</h2>
        <ul className="mt-3 panel">{ledger.data.map((l) => <li key={l.id} className="flex items-center justify-between gap-4 py-3 leading-snug"><span><span className="font-semibold">{l.kind}</span>{l.note && ` · ${l.note}`}<span className="tnum block text-ink-soft">{when(l.created_at)}</span></span><span className="tnum text-lg font-bold">{l.delta}</span></li>)}</ul>
      </section>
    </>
  )
}
