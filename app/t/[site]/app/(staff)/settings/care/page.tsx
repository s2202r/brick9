import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { CheckField, Field, SelectField, TextField } from '@/components/forms/field'
import { FormSheet } from '@/components/forms/form-sheet'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { PageTitle, PermissionDenied } from '@/components/ui/states'
import { CARE_SERVICES, MONTHS, type CareService, type Months } from '@/lib/domain/care'
import { formatRupees } from '@/lib/domain/money'
import { staffPage } from '@/lib/server/access'
import { saveCarePay, saveCareService } from '@/lib/server/care'
import { getT, pageTitle } from '@/lib/server/lang'
import { platformTerms } from '@/lib/server/public'
import { getSite } from '@/lib/server/site'

export const generateMetadata = pageTitle('nav.careServices')

export default async function CareServices({ params }: { params: Promise<{ site: string }> }) {
  const t = await getT()
  const site = await getSite((await params).site)
  const staff = await staffPage(site, ['owner'])
  if (!staff) return <PermissionDenied />
  const [services, settings, terms] = await Promise.all([
    staff.db.from('care_services').select('id, kind, name, detail, price_paise, months, is_active').eq('tenant_id', site.tenantId).order('created_at'),
    staff.db.from('tenant_settings').select('care_upi, care_pay_note').eq('tenant_id', site.tenantId).single(), platformTerms(),
  ])
  if (services.error ?? settings.error) throw new Error((services.error ?? settings.error)!.message)
  // The report on a caretaker's month is an ordinary regular visit.
  const creditsOf = (kind: CareService) => terms.care[kind === 'caretaker' ? 'care' : kind]
  const fields = (kind: CareService, s?: NonNullable<typeof services.data>[number]) => (
    <>
      <input type="hidden" name="kind" value={kind} />{s && <input type="hidden" name="id" value={s.id} />}
      <Field label={t('care.serviceName')} name="name" required minLength={2} maxLength={80} defaultValue={s?.name ?? (kind === 'work' ? '' : t(`care.kind.${kind}`))} />
      <TextField label={t('care.serviceDetail')} name="detail" maxLength={500} rows={3} defaultValue={s?.detail} hint={t('care.serviceDetailHelp')} />
      {kind === 'care' && <SelectField label={t('care.every')} name="months" defaultValue={s?.months ?? 1}>{MONTHS.map((m) => <option key={m} value={m}>{t(`care.months.${m}`)}</option>)}</SelectField>}
      <Field label={t(kind === 'care' ? 'care.pricePerVisit' : kind === 'caretaker' ? 'care.pricePerMonth' : 'care.price')} name="price" type="number" inputMode="decimal" min={1} step="any" defaultValue={s?.price_paise ? s.price_paise / 100 : undefined} hint={t('care.priceHelp')} />
      {s && <CheckField name="active" label={t('care.offered')} defaultChecked={s.is_active} />}
    </>
  )
  return (
    <>
      <PageTitle title={t('nav.careServices')} help={t('care.servicesHelp')} />
      {CARE_SERVICES.map((kind) => (
        <section key={kind} className="mb-8">
          <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-bold">{t(`care.kind.${kind}`)}</h2><FormSheet title={t(`care.kind.${kind}`)} trigger={<Button size="sm" variant="secondary" aria-label={`${t('care.addService')}: ${t(`care.kind.${kind}`)}`}>{t('care.addService')}</Button>} action={saveCareService} submit={t('common.save')}>{fields(kind)}</FormSheet></div>
          <p className="mt-1 max-w-[62ch] text-ink-soft">{t(`care.kindHelp.${kind}`)} {creditsOf(kind) === 0 ? t('care.creditsNone') : t('care.creditsEach', { n: creditsOf(kind) })}</p>
          <ul className="mt-3 panel empty:hidden">
            {services.data!.filter((s) => s.kind === kind).map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-4 py-3 leading-snug">
                <span className="min-w-0"><span className="flex flex-wrap items-center gap-2 text-lg font-semibold">{s.name}{!s.is_active && <Chip>{t('care.notOffered')}</Chip>}</span><span className="tnum block text-ink-soft">{[s.price_paise ? formatRupees(s.price_paise) : t('care.afterTalk'), kind === 'caretaker' ? t('care.eachMonth') : s.months && t(`care.months.${s.months as Months}`)].filter(Boolean).join(' · ')}</span></span>
                <FormSheet title={s.name} trigger={<Button size="sm" variant="secondary" aria-label={`${t('common.edit')}: ${s.name}`}>{t('common.edit')}</Button>} action={saveCareService} submit={t('common.save')}>{fields(kind, s)}</FormSheet>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <section className="card rounded-xl p-5">
        <h2 className="text-xl font-bold">{t('care.payTitle')}</h2>
        <p className="mt-1 mb-4 max-w-[62ch] text-ink-soft">{t('care.payHelp')}</p>
        <ActionForm action={saveCarePay} className="space-y-4">
          <Field label={t('care.upi')} name="upi" maxLength={160} autoCapitalize="none" autoComplete="off" defaultValue={settings.data!.care_upi} />
          <TextField label={t('care.payNote')} name="note" maxLength={400} rows={3} defaultValue={settings.data!.care_pay_note} hint={t('care.payNoteHelp')} />
          <SubmitButton block size="lg">{t('common.save')}</SubmitButton>
        </ActionForm>
      </section>
    </>
  )
}
