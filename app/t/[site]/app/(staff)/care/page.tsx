import Link from 'next/link'
import { CareChip } from '@/components/care/care-chip'
import { Field, SelectField, TextField } from '@/components/forms/field'
import { FormSheet } from '@/components/forms/form-sheet'
import { PointField } from '@/components/forms/point-field'
import { Button } from '@/components/ui/button'
import { LiveRefresh } from '@/components/ui/live-refresh'
import { EmptyState, PageTitle, PermissionDenied } from '@/components/ui/states'
import { CARE_TYPES } from '@/lib/domain/care'
import { formatRupees } from '@/lib/domain/money'
import { localDate, showDate } from '@/lib/domain/time'
import { staffPage } from '@/lib/server/access'
import { addCareProperty } from '@/lib/server/care'
import { getT, pageTitle } from '@/lib/server/lang'
import { areaOptions } from '@/lib/server/plot-options'
import { getSite } from '@/lib/server/site'
import { timeZoneOf } from '@/lib/server/time'
import { cn } from '@/lib/utils'

export const generateMetadata = pageTitle('nav.care')

export default async function Care({ params }: { params: Promise<{ site: string }> }) {
  const t = await getT()
  const site = await getSite((await params).site)
  const staff = await staffPage(site)
  if (!staff) return <PermissionDenied />
  const { db, membership } = staff
  const office = membership.role !== 'agent'
  const [jobs, zone, team, properties, plans, dues, services, areas] = await Promise.all([
    db.from('care_jobs').select('id, name, status, due_on, agent_membership_id, property_id, created_at, care_properties(label, locations(name_en, name_hi))').eq('tenant_id', site.tenantId).not('status', 'in', '(sent,cancelled)').order('due_on', { nullsFirst: true }).order('created_at').limit(300),
    timeZoneOf(site.tenantId),
    db.from('memberships').select('id, display_name').eq('tenant_id', site.tenantId),
    db.from('care_properties').select('id, property_type, label, locations(name_en, name_hi), care_clients(name)').eq('tenant_id', site.tenantId).order('created_at', { ascending: false }).limit(300),
    db.from('care_plans').select('id, property_id, name, next_on, status').eq('tenant_id', site.tenantId).in('status', ['requested', 'offered', 'active', 'paused']),
    office ? db.rpc('care_dues', { p_tenant: site.tenantId }) : { data: [], error: null },
    office ? db.from('care_services').select('id').eq('tenant_id', site.tenantId).eq('is_active', true).limit(1) : { data: [], error: null },
    office ? areaOptions(staff) : [],
  ])
  const failed = jobs.error ?? team.error ?? properties.error ?? plans.error ?? dues.error ?? services.error
  if (failed) throw new Error(failed.message)
  const today = localDate(new Date(), zone)
  const names = new Map(team.data!.map((m) => [m.id, m.display_name]))
  const owed = dues.data!.filter((d) => d.due_paise > 0)
  const wait = office ? ['requested', 'accepted', 'submitted'] : ['assigned', 'started']
  const groups = [
    { title: t(office ? 'care.needsYou' : 'care.yours'), rows: jobs.data!.filter((j) => wait.includes(j.status)) },
    { title: t(office ? 'care.running' : 'care.handedIn'), rows: jobs.data!.filter((j) => !wait.includes(j.status)) },
  ]
  const asked = plans.data!.filter((p) => p.status === 'requested')
  const planned = new Map(plans.data!.filter((p) => p.status === 'active').map((p) => [p.property_id, p.next_on]))
  const add = (
    <FormSheet title={t('care.addProperty')} trigger={<Button>{t('care.addProperty')}</Button>} action={addCareProperty} submit={t('common.save')}>
      <Field label={t('care.clientName')} name="name" required minLength={2} maxLength={80} />
      <Field label={t('book.phone')} name="phone" type="tel" inputMode="tel" required hint={t('care.phoneHelp')} />
      <SelectField label={t('enq.type')} name="type" required defaultValue=""><option value="" disabled>{t('common.choose')}</option>{CARE_TYPES.map((k) => <option key={k} value={k}>{t(`type.${k}`)}</option>)}</SelectField>
      <Field label={t('care.label')} name="label" required maxLength={160} hint={t('care.labelHelp')} />
      <SelectField label={t('enq.area')} name="area" defaultValue=""><option value="">{t('enq.any')}</option>{areas.map((a) => <option key={a.id} value={a.id}>{a.name}, {a.city}</option>)}</SelectField>
      <TextField label={t('care.details')} name="details" maxLength={1000} rows={3} hint={t('care.detailsHelp')} />
      <details><summary className="min-h-11 content-center font-medium">{t('care.pointTitle')}</summary><p className="mb-3 text-ink-soft">{t('care.pointHelp')}</p><PointField value="" optional /></details>
    </FormSheet>
  )
  return (
    <>
      <LiveRefresh />
      <PageTitle wide title={t('nav.care')} help={t(office ? 'care.help' : 'care.helpAgent')} action={office && <span className="flex flex-wrap gap-2">{add}<Button asChild variant="secondary"><Link href="/app/care/caretakers">{t('care.caretakers')}</Link></Button></span>} />
      {membership.role === 'owner' && services.data!.length === 0 && (
        <div className="card mb-7 flex flex-wrap items-center justify-between gap-4 rounded-xl p-5"><div className="max-w-[60ch]"><h2 className="text-xl font-bold">{t('care.setTitle')}</h2><p className="mt-1 text-ink-soft">{t('care.setHelp')}</p></div><Button asChild variant="secondary"><Link href="/app/settings/care">{t('nav.careServices')}</Link></Button></div>
      )}
      {office && (
        <ul className="mb-7 grid grid-cols-3 gap-2.5 lg:gap-5">
          {([[groups[0]!.rows.length + asked.length, t('care.needsYou')], [planned.size, t('care.underCare')], [formatRupees(owed.reduce((n, d) => n + d.due_paise, 0)), t('care.toCome')]] as const).map(([n, label]) => (
            <li key={label} className="stat flex flex-col justify-between gap-2 p-3.5 lg:p-5"><span className={cn('tnum wide leading-none font-extrabold wrap-anywhere', typeof n === 'number' ? 'text-3xl' : 'text-xl lg:text-3xl')}>{n}</span><span className="leading-tight text-ink-soft">{label}</span></li>
          ))}
        </ul>
      )}
      {asked.length > 0 && (
        <section className="mb-7"><h2 className="text-xl font-bold">{t('care.planAsked')}</h2><ul className="mt-3 panel">{asked.map((p) => <li key={p.id}><Link href={`/app/care/${p.property_id}`} className="flex min-h-16 items-center justify-between gap-4 py-3 font-semibold">{p.name}<span className="font-normal text-ink-soft">{properties.data!.find((x) => x.id === p.property_id)?.care_clients?.name}</span></Link></li>)}</ul></section>
      )}
      {groups.map((g) => g.rows.length > 0 && (
        <section key={g.title} className="mb-7">
          <h2 className="text-xl font-bold">{g.title}</h2>
          <ul className="mt-3 grid gap-3 lg:grid-cols-2">
            {g.rows.map((j) => {
              const late = j.due_on !== null && j.due_on < today && ['accepted', 'assigned', 'started'].includes(j.status)
              return (
                <li key={j.id}><Link href={`/app/care/jobs/${j.id}`} className="card press flex h-full items-start justify-between gap-3 rounded-lg p-4 leading-snug">
                  <span className="min-w-0"><span className="block text-lg font-bold">{j.name}</span><span className="block text-ink-soft">{[j.care_properties?.label, t.place(j.care_properties?.locations)].filter(Boolean).join(' · ')}</span>
                    <span className={cn('tnum mt-1 block', late ? 'font-semibold text-danger' : 'text-ink-soft')}>{[j.due_on && (late ? t('care.late', { date: showDate(j.due_on, t.lang) }) : showDate(j.due_on, t.lang)), office && j.agent_membership_id && names.get(j.agent_membership_id)].filter(Boolean).join(' · ')}</span></span>
                  <CareChip step={j.status} t={t} />
                </Link></li>
              )
            })}
          </ul>
        </section>
      ))}
      {office && properties.data!.length > 0 && (
        <section>
          <h2 className="text-xl font-bold">{t('care.properties')}</h2>
          <ul className="mt-3 panel">
            {properties.data!.map((p) => (
              <li key={p.id}><Link href={`/app/care/${p.id}`} className="flex min-h-16 items-center justify-between gap-4 py-3 leading-snug">
                <span className="min-w-0"><span className="block font-semibold">{p.label}</span><span className="block text-ink-soft">{[t(`type.${p.property_type}`), p.care_clients?.name, t.place(p.locations)].filter(Boolean).join(' · ')}</span></span>
                {planned.get(p.id) && <span className="tnum shrink-0 text-right text-ink-soft">{t('care.nextVisit')}<br />{showDate(planned.get(p.id)!, t.lang)}</span>}
              </Link></li>
            ))}
          </ul>
        </section>
      )}
      {(office ? properties.data!.length === 0 : jobs.data!.length === 0) && <EmptyState title={t(office ? 'care.empty' : 'care.emptyAgent')} help={t(office ? 'care.emptyHelp' : 'care.emptyAgentHelp')} />}
    </>
  )
}
