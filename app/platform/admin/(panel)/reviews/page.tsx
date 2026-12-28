import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { Field } from '@/components/forms/field'
import { FormSheet } from '@/components/forms/form-sheet'
import { Stars } from '@/components/public/stars'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { EmptyState, PageTitle } from '@/components/ui/states'
import { adminDb } from '@/lib/server/admin-reads'
import { getT, pageTitle } from '@/lib/server/lang'
import { hideReview } from '@/lib/server/platform-admin'

export const generateMetadata = pageTitle('nav.reviews')

export default async function AdminReviews() {
  const t = await getT()
  const { data, error } = await (await adminDb()).rpc('admin_reviews')
  if (error) throw new Error(error.message)
  return (
    <>
      <PageTitle wide title={t('nav.reviews')} help={t('admin.reviewsHelp2')} />
      {data.length === 0 && <EmptyState title={t('reviews.none')} />}
      <ul className="grid gap-4 lg:grid-cols-2">
        {data.map((r) => (
          <li key={r.id} className="card flex flex-col rounded-xl p-5">
            <div className="flex items-start justify-between gap-3"><h2 className="text-xl leading-tight font-bold">{r.tenant}</h2>{r.hidden_reason ? <Chip tone="danger">{t('reviews.hidden')}</Chip> : r.asked_text && <Chip tone="warning">{t('reviews.asked')}</Chip>}</div>
            <p className="mt-2 flex flex-wrap items-center gap-2"><Stars n={r.stars} t={t} />{r.shown_name}</p>
            {r.body && <p className="mt-2 whitespace-pre-line wrap-anywhere">{r.body}</p>}
            {r.reply && <p className="mt-2 rounded-md bg-sunken px-4 py-3 whitespace-pre-line wrap-anywhere">{r.reply}</p>}
            {r.asked_text && <p className="mt-3 font-semibold wrap-anywhere">{t('admin.reviewAsked')}: {r.asked_text}</p>}
            {r.hidden_reason && <p className="mt-3 wrap-anywhere">{t('reviews.hiddenWhy', { reason: r.hidden_reason })}</p>}
            <div className="mt-auto flex flex-wrap gap-2 pt-5">
              {r.hidden_reason ? <ActionForm action={hideReview}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="reason" value="" /><SubmitButton size="sm" variant="secondary">{t('admin.reviewShow')}</SubmitButton></ActionForm>
                : <>
                  <FormSheet title={t('admin.reviewHide')} trigger={<Button size="sm" variant="secondary">{t('admin.reviewHide')}</Button>} action={hideReview} submit={t('admin.reviewHide')}><input type="hidden" name="id" value={r.id} /><Field label={t('admin.reviewReason')} name="reason" required minLength={3} maxLength={300} hint={t('admin.reviewReasonHelp')} /></FormSheet>
                  {r.asked_text && <ActionForm action={hideReview}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="reason" value="" /><SubmitButton size="sm" variant="quiet">{t('admin.reviewKeep')}</SubmitButton></ActionForm>}
                </>}
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}
