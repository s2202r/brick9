import Link from 'next/link'
import { redirect } from 'next/navigation'
import { LoginForm } from '@/components/forms/login-form'
import { StaffWords } from '@/components/ui/staff-words'
import { currentUserId } from '@/lib/server/access'
import { makeTicket } from '@/lib/server/human'
import { getT, pageTitle } from '@/lib/server/lang'
import { requestHost } from '@/lib/server/site'

export const generateMetadata = pageTitle('signup.title')

export default async function Signup() {
  const t = await getT()
  if (await currentUserId()) redirect('/onboarding')
  return (
    <div className="mx-auto max-w-md px-4 pt-10">
      <h1 className="text-[2.375rem] leading-[1.05] font-extrabold">{t('signup.title')}</h1>
      <p className="mt-3 mb-7 text-lg text-ink-soft">{t('signup.help')}</p>
      <StaffWords><LoginForm next="/onboarding" ticket={makeTicket((await requestHost()) ?? '')} /></StaffWords>
      <p className="mt-6 text-ink-soft">{t('signup.privacy')} <Link href="/terms" className="font-medium text-accent-text underline underline-offset-4">{t('market.terms')}</Link></p>
    </div>
  )
}
