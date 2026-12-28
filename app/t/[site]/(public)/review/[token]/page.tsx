import type { Metadata } from 'next'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { CheckField, Field, TextField } from '@/components/forms/field'
import { PageHead } from '@/components/public/page-head'
import { StarPicker } from '@/components/public/star-picker'
import { Toaster } from '@/components/ui/toast'
import { customerReview } from '@/lib/server/customer-public'
import { saveReview } from '@/lib/server/customer-public-actions'
import { getT } from '@/lib/server/lang'
import { getSite } from '@/lib/server/site'

/** The address is the customer's key, so it is kept out of search and out of other sites' logs. */
export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getT())('review.write'), robots: { index: false, follow: false }, referrer: 'no-referrer' })

export default async function Review({ params }: { params: Promise<{ site: string; token: string }> }) {
  const t = await getT()
  const { site: segment, token } = await params
  const site = await getSite(segment)
  const page = await customerReview(site.tenantId, token)
  if (!page) return <><PageHead title={t('review.write')} /><p className="mx-auto max-w-md px-4 pt-8 text-lg">{t('review.invalid', { tenant: site.name })}</p></>
  const r = page.review
  return (
    <>
      <PageHead title={t(r ? 'review.change' : 'review.write')} text={t('review.text', { tenant: site.name })} />
      <div className="mx-auto max-w-2xl space-y-6 px-4 pt-8 lg:pt-12">
        {r?.hidden && <p className="card rounded-xl p-5 font-semibold">{t('review.hidden', { reason: r.reason })}</p>}
        {r?.reply && <div className="card rounded-xl p-5"><p className="font-semibold">{t('review.replyFrom', { tenant: site.name })}</p><p className="whitespace-pre-line wrap-anywhere">{r.reply}</p></div>}
        <ActionForm action={saveReview} className="card space-y-5 rounded-xl p-5 sm:p-7">
          <input type="hidden" name="token" value={token} />
          <StarPicker value={r?.stars} />
          <TextField label={t('review.body')} name="body" maxLength={1000} rows={6} defaultValue={r?.body} hint={t('review.bodyHelp')} />
          <Field label={t('review.name')} name="name" required minLength={2} maxLength={60} defaultValue={r?.name ?? page.name} hint={t('review.nameHelp')} />
          <CheckField name="agree" required label={t('review.agree', { tenant: site.name })} />
          <SubmitButton block size="lg">{t(r ? 'common.save' : 'review.send')}</SubmitButton>
        </ActionForm>
        {/* The form stays when the review is gone, because it says so. */}
        <ActionForm action={saveReview} confirm={t('review.removeAsk')}><input type="hidden" name="token" value={token} /><input type="hidden" name="remove" value="yes" />{r && <SubmitButton variant="secondary">{t('review.remove')}</SubmitButton>}</ActionForm>
        <p className="text-ink-soft">{t('review.rules', { tenant: site.name })}</p>
      </div>
      <Toaster />
    </>
  )
}
