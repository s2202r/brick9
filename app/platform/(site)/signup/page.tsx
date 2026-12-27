import { EntryScene } from '@/components/art/entry-scene'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { LoginForm } from '@/components/forms/login-form'
import { StaffWords } from '@/components/ui/staff-words'
import { policyPath } from '@/lib/domain/policies'
import { currentUserId } from '@/lib/server/access'
import { makeTicket } from '@/lib/server/human'
import { loginWays } from '@/lib/server/integrations'
import { getT, pageTitle } from '@/lib/server/lang'
import { requestHost } from '@/lib/server/site'

export const generateMetadata = pageTitle('signup.title')

export default async function Signup() {
  const t = await getT()
  if (await currentUserId()) redirect('/onboarding')
  return (
    <EntryScene inside>
      <h1 className="text-[1.75rem] leading-[1.05] font-extrabold">{t('signup.title')}</h1>
      <p className="mt-3 mb-7 text-lg text-ink-soft">{t('signup.help')}</p>
      <StaffWords><LoginForm ways={await loginWays()} next="/onboarding" ticket={makeTicket((await requestHost()) ?? '')} /></StaffWords>
      <p className="mt-6 text-ink-soft">{t('signup.privacy')} {t('policy.agree')}{' '}
        {(['terms', 'privacy', 'code-of-conduct'] as const).map((p, i) => <span key={p}>{i > 0 && ', '}<Link href={policyPath(p)} className="font-medium text-accent-text underline underline-offset-4">{t(`policy.${p}`)}</Link></span>)}</p>
    </EntryScene>
  )
}
