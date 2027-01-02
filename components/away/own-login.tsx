import { OwnEmailForm } from '@/components/forms/own-email-form'
import { integration } from '@/lib/server/integrations'
import { getT } from '@/lib/server/lang'
import { sessionClient } from '@/lib/server/supabase'

/** What this person logs in with, and a way to add an email address. */
export async function OwnLogin() {
  const [t, db, ready] = [await getT(), await sessionClient(), (await integration('email')) !== null]
  const { data } = await db.auth.getUser()
  const [phone, email] = [data.user?.phone, data.user?.email]
  return (
    <section className="card mb-8 p-5 lg:p-7">
      <h2 className="text-xl font-bold">{t('ownEmail.title')}</h2>
      <p className="mt-1 mb-4 max-w-[60ch] text-ink-soft">{t('ownEmail.help')}</p>
      <dl className="mb-4 grid grid-cols-[auto_1fr] gap-x-5 gap-y-1">
        {phone && <><dt className="text-ink-soft">{t('login.phone')}</dt><dd className="tnum font-semibold">+{phone}</dd></>}
        {email && <><dt className="text-ink-soft">{t('login.email')}</dt><dd className="font-semibold break-all">{email}</dd></>}
      </dl>
      {ready ? <OwnEmailForm has={!!email} /> : <p role="status" className="font-medium">{t('ownEmail.notYet')}</p>}
    </section>
  )
}
