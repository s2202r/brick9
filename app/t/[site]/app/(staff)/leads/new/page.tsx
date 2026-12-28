import Link from 'next/link'
import { LeadForm } from '@/components/away/lead-form'
import { SubmitButton } from '@/components/forms/action-form'
import { Field, SelectField, TextField } from '@/components/forms/field'
import { Button } from '@/components/ui/button'
import { EmptyState, PageTitle, PermissionDenied } from '@/components/ui/states'
import { SOURCES } from '@/lib/domain/leads'
import { fromRow, kindText } from '@/lib/domain/property'
import { getT, pageTitle } from '@/lib/server/lang'
import { staffPage } from '@/lib/server/access'
import { getSite } from '@/lib/server/site'

export const generateMetadata = pageTitle('nav.add')

export default async function NewLead({ params, searchParams }: { params: Promise<{ site: string }>; searchParams: Promise<{ plot?: string }> }) {
  const t = await getT()
  const site = await getSite((await params).site)
  const staff = await staffPage(site)
  if (!staff) return <PermissionDenied />
  const [areas, plots] = await Promise.all([
    staff.db.from('tenant_locations').select('location_id, locations!inner(name_en, name_hi, level, parent:parent_id(name_en, name_hi))').eq('tenant_id', site.tenantId).eq('locations.level', 'area').order('sort_order'),
    staff.db.from('plots').select('id, code, property_type, for_rent, name, bedrooms, size_entered, land_units(name_en, name_hi), locations(name_en, name_hi)').eq('tenant_id', site.tenantId).in('status', ['published', 'paused']).order('created_at', { ascending: false }).limit(200),
  ])
  if (areas.error ?? plots.error) throw new Error((areas.error ?? plots.error)!.message)
  const isAgent = staff.membership.role === 'agent'
  const wanted = (await searchParams).plot
  const start = plots.data!.some((p) => p.id === wanted) ? `plot:${wanted}` : ''

  if (areas.data!.length === 0) {
    return <EmptyState title={t('plots.noAreas')} help={t('leads.noAreas')} action={staff.membership.role === 'owner' && <Button asChild><Link href="/app/settings/locations">{t('nav.areas')}</Link></Button>} />
  }
  return (
    <>
      <PageTitle title={t('nav.add')} help={t(isAgent ? 'leads.newAgent' : 'leads.newStaff')} />
      <LeadForm member={staff.membership.id}>
        <Field label={t('leads.phone')} name="phone" type="tel" inputMode="tel" required autoComplete="off" />
        <Field label={t('leads.name')} name="name" required maxLength={120} autoComplete="off" />
        <SelectField label={t('leads.interest')} name="interest" required defaultValue={start}>
          <option value="" disabled>{t('common.choose')}</option>
          <optgroup label={t('nav.areas')}>{areas.data!.map((a) => <option key={a.location_id} value={`area:${a.location_id}`}>{t.place(a.locations)}, {t.place(a.locations.parent)}</option>)}</optgroup>
          {plots.data!.length > 0 && <optgroup label={t('nav.plots')}>{plots.data!.map((p) => <option key={p.id} value={`plot:${p.id}`}>{p.code.toUpperCase()} · {kindText(fromRow(p), t)} · {p.size_entered.toLocaleString('en-IN')} {t.place(p.land_units)} · {t.place(p.locations)}</option>)}</optgroup>}
        </SelectField>
        {!isAgent && <SelectField label={t('leads.source')} name="source" defaultValue="phone">{SOURCES.map((s) => <option key={s} value={s}>{t(`source.${s}`)}</option>)}</SelectField>}
        <TextField label={t('leads.note')} name="note" maxLength={1000} rows={3} />
        <SubmitButton block size="lg">{t('leads.save')}</SubmitButton>
      </LeadForm>
    </>
  )
}
