import { Download, Phone } from 'lucide-react'
import { CheckField, TextField } from '@/components/forms/field'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { FormSheet } from '@/components/forms/form-sheet'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { EmptyState, PageTitle, PermissionDenied } from '@/components/ui/states'
import { daysUntil, showDate, showDateTime } from '@/lib/domain/time'
import { staffPage } from '@/lib/server/access'
import { getT, pageTitle } from '@/lib/server/lang'
import { closeRequest, eraseBuyer } from '@/lib/server/privacy'
import { getSite } from '@/lib/server/site'
import { timeZoneOf } from '@/lib/server/time'

export const generateMetadata = pageTitle('nav.requests')

export default async function PrivacyRequests({ params }: { params: Promise<{ site: string }> }) {
  const t = await getT()
  const site = await getSite((await params).site)
  const staff = await staffPage(site, ['owner'])
  if (!staff) return <PermissionDenied />
  const [{ data, error }, zone] = await Promise.all([
    staff.db.from('privacy_requests').select('id, kind, name, phone, message, status, answer, due_at, handled_at, created_at').eq('tenant_id', site.tenantId).order('status', { ascending: false }).order('created_at', { ascending: false }).limit(100),
    timeZoneOf(site.tenantId),
  ])
  if (error) throw new Error(error.message)
  const open = data.filter((r) => r.status === 'open').toReversed()
  const closed = data.filter((r) => r.status !== 'open')
  return (
    <>
      <PageTitle title={t('nav.requests')} help={t('requests.help')} />
      {data.length === 0 && <EmptyState title={t('requests.empty')} help={t('requests.emptyHelp')} />}
      <ul className="space-y-4">
        {open.map((r) => {
          const left = daysUntil(r.due_at, new Date())
          const hidden = <input type="hidden" name="request" value={r.id} />
          const kind = t(`requests.kind.${r.kind as 'copy'}`)
          return (
            <li key={r.id} className="card p-5">
              <div className="flex items-start justify-between gap-3"><h2 className="text-xl leading-tight font-bold">{kind}</h2><Chip tone={left <= 5 ? 'danger' : 'neutral'}>{t('requests.daysLeft', { n: left })}</Chip></div>
              <p className="tnum mt-1 text-ink-soft">{[r.name, r.phone, showDateTime(r.created_at, zone, t.lang)].filter(Boolean).join(' · ')}</p>
              {r.message && <p className="mt-3 rounded-md bg-sunken px-4 py-3 whitespace-pre-line">{r.message}</p>}
              <p className="mt-3">{t(`requests.do.${r.kind as 'copy'}`)}</p>
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {r.phone && <Button asChild><a href={`tel:${r.phone}`}><Phone />{t('requests.call')}</a></Button>}
                {(r.kind === 'copy' || r.kind === 'correct') && <Button asChild variant="secondary"><a href={`/app/privacy-requests/${r.id}/export`} download><Download />{t('requests.export')}</a></Button>}
                {r.kind === 'erase'
                  ? (
                    <FormSheet title={t('requests.erase')} trigger={<Button variant="danger">{t('requests.erase')}</Button>} action={eraseBuyer} submit={t('requests.eraseNow')}>
                      {hidden}<p>{t('requests.eraseHelp')}</p><CheckField name="called" label={t('requests.called')} />
                    </FormSheet>
                  )
                  : <ActionForm action={closeRequest}>{hidden}<input type="hidden" name="status" value="done" /><SubmitButton block variant="secondary">{t(r.kind === 'stop' ? 'requests.stopNow' : 'requests.done')}</SubmitButton></ActionForm>}
                <FormSheet title={t('requests.refuse')} trigger={<Button variant="quiet">{t('requests.refuse')}</Button>} action={closeRequest} submit={t('requests.refuse')}>
                  {hidden}<input type="hidden" name="status" value="refused" /><p className="text-ink-soft">{t('requests.refuseHelp')}</p>
                  <TextField label={t('leads.reason')} name="answer" required minLength={3} maxLength={500} />
                </FormSheet>
              </div>
            </li>
          )
        })}
      </ul>
      {closed.length > 0 && (
        <section className="mt-8">
          <h2 className="text-xl font-bold">{t('requests.closed')}</h2>
          <ul className="mt-3 panel">
            {closed.map((r) => <li key={r.id} className="py-3 leading-snug"><p className="flex items-center justify-between gap-3 font-semibold">{t(`requests.kind.${r.kind as 'copy'}`)}<Chip tone={r.status === 'done' ? 'success' : 'neutral'}>{t(`requests.is.${r.status as 'done'}`)}</Chip></p><p className="tnum text-ink-soft">{showDate(r.handled_at!.slice(0, 10), t.lang)}{r.answer && ` · ${r.answer}`}</p></li>)}
          </ul>
        </section>
      )}
    </>
  )
}
