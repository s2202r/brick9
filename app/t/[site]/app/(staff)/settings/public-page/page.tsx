import { ExternalLink } from 'lucide-react'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { Field, SelectField, TextField } from '@/components/forms/field'
import { FormSheet } from '@/components/forms/form-sheet'
import { Chip } from '@/components/ui/chip'
import { Button } from '@/components/ui/button'
import { PageTitle, PermissionDenied } from '@/components/ui/states'
import { SOCIAL, socialName, type Social } from '@/lib/domain/social'
import { DEALER_CHECKS } from '@/lib/domain/directory'
import { showDate } from '@/lib/domain/time'
import { originOf } from '@/lib/server/env'
import { staffPage } from '@/lib/server/access'
import { getT, pageTitle } from '@/lib/server/lang'
import { platformAddress, platformName } from '@/lib/server/platform'
import { getSite } from '@/lib/server/site'
import { removeRera, saveListed, savePublicPage, saveRera } from '@/lib/server/site-settings'

export const generateMetadata = pageTitle('nav.website')

export default async function PublicPage({ params }: { params: Promise<{ site: string }> }) {
  const t = await getT()
  const site = await getSite((await params).site)
  const staff = await staffPage(site, ['owner'])
  if (!staff) return <PermissionDenied />
  const [tenant, settings, rera, states] = await Promise.all([
    staff.db.from('tenants').select('contact_phone, whatsapp_phone, contact_email, in_directory, verified_on, verified_checks').eq('id', site.tenantId).single(),
    staff.db.from('tenant_settings').select('headline_template, home_title_template, area_title_template, about, legal_name, address, social').eq('tenant_id', site.tenantId).single(),
    staff.db.from('tenant_rera_registrations').select('state_id, number, valid_until, locations(name_en, name_hi)').eq('tenant_id', site.tenantId).order('number'),
    staff.db.from('locations').select('id, name_en, name_hi').eq('level', 'state').eq('is_active', true).order('name_en'),
  ])
  const failed = tenant.error ?? settings.error ?? rera.error ?? states.error
  if (failed) throw new Error(failed.message)
  const [c, s] = [tenant.data!, settings.data!]
  const social = s.social as Partial<Record<Social, string>>
  const [platform, main] = [await platformName(), await platformAddress()]
  const seen = DEALER_CHECKS.filter((k) => c.verified_checks.includes(k)).map((k) => t(`dealers.check.${k}`)).join(', ')
  return (
    <>
      <PageTitle title={t('nav.website')} help={t('page.help')} action={<Button asChild variant="secondary" size="sm"><a href="/" target="_blank" rel="noreferrer"><ExternalLink />{t('page.open')}</a></Button>} />
      <ActionForm action={savePublicPage} className="space-y-5">
        <Field label={t('page.headline')} name="headline" required maxLength={160} defaultValue={s.headline_template} hint={t('page.templateHelp')} />
        <TextField label={t('page.about')} name="about" maxLength={2000} defaultValue={s.about} hint={t('page.aboutHelp')} />
        <h2 className="pt-3 text-xl font-bold">{t('page.contact')}</h2>
        <Field label={t('page.phone')} name="phone" type="tel" inputMode="tel" defaultValue={c.contact_phone ?? ''} />
        <Field label={t('page.whatsapp')} name="whatsapp" type="tel" inputMode="tel" defaultValue={c.whatsapp_phone ?? ''} />
        <Field label={t('page.email')} name="email" type="email" defaultValue={c.contact_email ?? ''} />
        <Field label={t('page.legalName')} name="legalName" maxLength={160} defaultValue={s.legal_name} hint={t('page.legalHelp')} />
        <TextField label={t('page.address')} name="address" maxLength={400} rows={3} defaultValue={s.address} />
        <h2 className="pt-3 text-xl font-bold">{t('page.social')}</h2>
        <p className="text-ink-soft">{t('page.socialHelp')}</p>
        {SOCIAL.map((k) => <Field key={k} label={socialName(k)} name={`social_${k}`} maxLength={300} inputMode="url" autoCapitalize="none" autoCorrect="off" defaultValue={social[k] ?? ''} />)}
        <h2 className="pt-3 text-xl font-bold">{t('page.google')}</h2>
        <Field label={t('page.homeTitle')} name="homeTitle" required maxLength={160} defaultValue={s.home_title_template} hint={t('page.templateHelp')} />
        <Field label={t('page.areaTitle')} name="areaTitle" required maxLength={160} defaultValue={s.area_title_template} />
        <SubmitButton block size="lg">{t('common.save')}</SubmitButton>
      </ActionForm>

      <section className="mt-10">
        <h2 className="text-xl font-bold">{t('page.rera')}</h2>
        <p className="mt-1 text-ink-soft">{t('page.reraHelp')}</p>
        {rera.data!.length > 0 && <ul className="mt-3 panel">
          {rera.data!.map((r) => (
            <li key={r.state_id} className="flex items-center gap-3 py-3">
              <span className="min-w-0 flex-1 leading-snug"><span className="block font-semibold">{t.place(r.locations)}</span><span className="block break-all text-ink-soft">{r.number}{r.valid_until && ` · ${t('page.until', { date: showDate(r.valid_until, t.lang) })}`}</span></span>
              <ActionForm action={removeRera} confirm={t('page.reraRemove')}><input type="hidden" name="state" value={r.state_id} /><SubmitButton size="sm" variant="secondary" aria-label={`${t('common.remove')}: ${r.number}`}>{t('common.remove')}</SubmitButton></ActionForm>
            </li>
          ))}
        </ul>}
        <div className="mt-4">
          <FormSheet title={t('page.reraAdd')} trigger={<Button variant="secondary">{t('page.reraAdd')}</Button>} action={saveRera} submit={t('common.save')}>
            <SelectField label={t('page.state')} name="state" required defaultValue=""><option value="" disabled>{t('common.choose')}</option>{states.data!.map((l) => <option key={l.id} value={l.id}>{t.place(l)}</option>)}</SelectField>
            <Field label={t('page.reraNumber')} name="number" required minLength={3} maxLength={80} />
            <Field label={t('page.reraUntil')} name="until" type="date" />
          </FormSheet>
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-bold">{t('page.listTitle', { platform })}</h2>
        <p className="mt-1 text-ink-soft">{t('page.listHelp')} {t('page.listWaiting')} {main && <a href={`${originOf(main)}/dealers`} target="_blank" rel="noreferrer" className="font-medium text-accent-text underline underline-offset-4">{t('dealers.all')}</a>}</p>
        {c.verified_on && seen ? <p className="mt-3 flex flex-wrap items-center gap-2"><Chip tone="success">{t('dealers.verified')}</Chip>{t('dealers.verifiedBy', { platform, date: showDate(c.verified_on, t.lang), list: seen })}</p> : <p className="mt-3">{t('page.notVerified')}</p>}
        <ActionForm action={saveListed} className="mt-4">
          {!c.in_directory && <input type="hidden" name="listed" value="on" />}
          <SubmitButton variant={c.in_directory ? 'secondary' : 'primary'}>{t(c.in_directory ? 'page.listOff' : 'page.listOn')}</SubmitButton>
        </ActionForm>
      </section>
    </>
  )
}
