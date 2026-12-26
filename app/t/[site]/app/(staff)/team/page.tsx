import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { CheckField, SelectField } from '@/components/forms/field'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { Sheet } from '@/components/ui/sheet'
import { PageTitle, PermissionDenied } from '@/components/ui/states'
import { ROLES } from '@/lib/domain/types'
import { getT, pageTitle } from '@/lib/server/lang'
import { staffPage } from '@/lib/server/access'
import { loginWays } from '@/lib/server/integrations'
import { getSite } from '@/lib/server/site'
import { revokeInvite, updateMember } from '@/lib/server/team'
import { InviteForm } from './invite-form'

export const generateMetadata = pageTitle('nav.team')

export default async function Team({ params }: { params: Promise<{ site: string }> }) {
  const t = await getT()
  const site = await getSite((await params).site)
  const staff = await staffPage(site, ['owner'])
  if (!staff) return <PermissionDenied />
  const own = { column: 'tenant_id' as const, value: site.tenantId }
  const [members, invites, cities, covers] = await Promise.all([
    staff.db.from('memberships').select('id, display_name, phone, email, role, status').eq(own.column, own.value).order('created_at'),
    staff.db.from('invites').select('id, display_name, phone, email, role, expires_at').eq(own.column, own.value).is('accepted_at', null).is('revoked_at', null).order('created_at', { ascending: false }),
    staff.db.from('tenant_locations').select('location_id, locations!inner(name_en, name_hi, level)').eq(own.column, own.value).eq('locations.level', 'city').order('sort_order'),
    staff.db.from('membership_locations').select('membership_id, location_id').eq(own.column, own.value),
  ])
  const failed = members.error ?? invites.error ?? cities.error ?? covers.error
  if (failed) throw new Error(failed.message)
  const now = new Date().toISOString()

  return (
    <>
      <PageTitle wide title={t('nav.team')} help={t('team.help')} action={<InviteForm ways={await loginWays()} />} />
      <ol className="mb-7 grid gap-3 sm:grid-cols-3">
        {(['team.step1', 'team.step2', 'team.step3'] as const).map((key, i) => <li key={key} className="card flex items-start gap-3 p-4"><span className="tnum wide text-3xl leading-none font-extrabold text-accent-text" aria-hidden>{i + 1}</span><span className="leading-snug">{t(key)}</span></li>)}
      </ol>
      <ul className="panel">
        {members.data!.map((m) => {
          const mine = new Set(covers.data!.filter((c) => c.membership_id === m.id).map((c) => c.location_id))
          return (
            <li key={m.id} className="flex items-center gap-3 py-3">
              <div className="min-w-0 flex-1 leading-snug">
                <p className="flex flex-wrap items-center gap-2 font-semibold">{m.display_name}{m.status === 'disabled' && <Chip tone="danger">{t('team.disabled')}</Chip>}</p>
                <p className="tnum text-ink-soft">{t(`role.${m.role}`)} · {m.phone ?? m.email}</p>
              </div>
              <Sheet title={m.display_name} trigger={<Button variant="secondary" size="sm" aria-label={`${t('common.edit')}: ${m.display_name}`}>{t('common.edit')}</Button>}>
                <ActionForm action={updateMember} className="space-y-4">
                  <input type="hidden" name="id" value={m.id} />
                  <SelectField label={t('team.role')} name="role" defaultValue={m.role}>{ROLES.map((r) => <option key={r} value={r}>{t(`role.${r}`)}</option>)}</SelectField>
                  <SelectField label={t('team.access')} name="status" defaultValue={m.status}>
                    <option value="active">{t('team.active')}</option>
                    <option value="disabled">{t('team.disabled')}</option>
                  </SelectField>
                  <fieldset>
                    <legend className="font-medium">{t('team.cities')}</legend>
                    <p className="text-base text-ink-soft">{t('team.citiesHelp')}</p>
                    {cities.data!.map((c) => <CheckField key={c.location_id} name="cities" value={c.location_id} defaultChecked={mine.has(c.location_id)} label={t.place(c.locations)} />)}
                  </fieldset>
                  <SubmitButton block size="lg">{t('common.save')}</SubmitButton>
                </ActionForm>
              </Sheet>
            </li>
          )
        })}
      </ul>
      {invites.data!.length > 0 && (
        <section className="mt-8">
          <h2 className="text-xl font-bold">{t('team.waiting')}</h2>
          <ul className="mt-1 divide-y divide-line">
            {invites.data!.map((i) => (
              <li key={i.id} className="flex items-center gap-3 py-3">
                <div className="min-w-0 flex-1 leading-snug">
                  <p className="flex flex-wrap items-center gap-2 font-semibold">{i.display_name}{i.expires_at <= now && <Chip tone="warning">{t('team.expired')}</Chip>}</p>
                  <p className="tnum text-ink-soft">{t(`role.${i.role}`)} · {i.phone ?? i.email}</p>
                </div>
                <ActionForm action={revokeInvite}>
                  <input type="hidden" name="id" value={i.id} />
                  <SubmitButton variant="secondary" size="sm">{t('team.revoke')}</SubmitButton>
                </ActionForm>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
