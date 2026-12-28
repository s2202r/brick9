import { Phone } from 'lucide-react'
import Link from 'next/link'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { CheckField, Field, TextField } from '@/components/forms/field'
import { FormSheet } from '@/components/forms/form-sheet'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { EmptyState, PageTitle, PermissionDenied } from '@/components/ui/states'
import type { Hours } from '@/lib/domain/care'
import { localDate, showDate } from '@/lib/domain/time'
import { staffPage } from '@/lib/server/access'
import { removeCaretaker, saveCaretaker } from '@/lib/server/care'
import { getT, pageTitle } from '@/lib/server/lang'
import { getSite } from '@/lib/server/site'
import { timeZoneOf } from '@/lib/server/time'

export const generateMetadata = pageTitle('care.caretakers')

export default async function Caretakers({ params }: { params: Promise<{ site: string }> }) {
  const t = await getT()
  const site = await getSite((await params).site)
  const staff = await staffPage(site, ['owner', 'manager'])
  if (!staff) return <PermissionDenied />
  const [people, plans, zone] = await Promise.all([
    staff.db.from('care_caretakers').select('id, name, phone, note, id_seen_on').eq('tenant_id', site.tenantId).eq('is_active', true).order('name'),
    staff.db.from('care_plans').select('caretaker_id, hours, care_properties(id, label)').eq('tenant_id', site.tenantId).not('caretaker_id', 'is', null).neq('status', 'ended'),
    timeZoneOf(site.tenantId),
  ])
  if (people.error ?? plans.error) throw new Error((people.error ?? plans.error)!.message)
  const today = localDate(new Date(), zone)
  const fields = (p?: NonNullable<typeof people.data>[number]) => (
    <>
      {p && <input type="hidden" name="id" value={p.id} />}
      <Field label={t('book.name')} name="name" required minLength={2} maxLength={80} defaultValue={p?.name} />
      <Field label={t('book.phone')} name="phone" type="tel" inputMode="tel" required defaultValue={p?.phone ?? ''} />
      <TextField label={t('care.caretakerNote')} name="note" maxLength={500} rows={2} defaultValue={p?.note} hint={t('care.caretakerNoteHelp')} />
      <Field label={t('care.idSeen')} name="seen" type="date" max={today} defaultValue={p?.id_seen_on ?? ''} hint={t('care.idSeenHelp')} />
      {!p && <CheckField name="agreed" required label={t('care.caretakerAgreed')} />}
    </>
  )
  const add = <FormSheet title={t('care.addCaretaker')} trigger={<Button>{t('care.addCaretaker')}</Button>} action={saveCaretaker} submit={t('common.save')}>{fields()}</FormSheet>
  return (
    <>
      <PageTitle wide title={t('care.caretakers')} help={t('care.caretakersHelp')} action={<span className="flex flex-wrap gap-2">{people.data!.length > 0 && add}<Button asChild variant="secondary"><Link href="/app/care">{t('nav.care')}</Link></Button></span>} />
      {people.data!.length === 0 && <EmptyState title={t('care.noCaretakers')} help={t('care.noCaretakersHelp')} action={add} />}
      <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 lg:gap-6">
        {people.data!.map((p) => {
          const at = plans.data!.filter((x) => x.caretaker_id === p.id)
          return (
            <li key={p.id} className="card flex flex-col rounded-xl p-5">
              <h2 className="text-xl font-bold">{p.name}</h2>
              <p className="mt-2"><Chip tone={p.id_seen_on ? 'success' : 'warning'}>{p.id_seen_on ? t('care.idSeenOn', { date: showDate(p.id_seen_on, t.lang) }) : t('care.idNotSeen')}</Chip></p>
              {p.note && <p className="mt-3 whitespace-pre-line text-ink-soft wrap-anywhere">{p.note}</p>}
              <ul className="mt-3">{at.map((x) => <li key={x.care_properties?.id}><Link href={`/app/care/${x.care_properties?.id}`} className="flex min-h-11 items-center font-medium text-accent-text underline underline-offset-4">{x.care_properties?.label} · {t(`care.hours.${x.hours as Hours}`)}</Link></li>)}</ul>
              {at.length === 0 && <p className="text-ink-soft">{t('care.caretakerFree')}</p>}
              <div className="mt-auto flex flex-wrap items-start gap-2 pt-4">
                <Button asChild size="sm" variant="secondary"><a href={`tel:${p.phone}`} aria-label={`${t('home.call')}: ${p.name}`}><Phone />{t('home.call')}</a></Button>
                <FormSheet title={p.name} trigger={<Button size="sm" variant="secondary" aria-label={`${t('common.edit')}: ${p.name}`}>{t('common.edit')}</Button>} action={saveCaretaker} submit={t('common.save')}>{fields(p)}</FormSheet>
                {at.length === 0 && <ActionForm action={removeCaretaker} confirm={t('care.removeCaretaker', { name: p.name })}><input type="hidden" name="id" value={p.id} /><SubmitButton size="sm" variant="quiet" aria-label={`${t('common.remove')}: ${p.name}`}>{t('common.remove')}</SubmitButton></ActionForm>}
              </div>
            </li>
          )
        })}
      </ul>
    </>
  )
}
