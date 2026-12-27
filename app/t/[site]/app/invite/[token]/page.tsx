import { EntryScene } from '@/components/art/entry-scene'
import { redirect } from 'next/navigation'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { PlotOutline } from '@/components/plot/plot-outline'
import { Button } from '@/components/ui/button'
import { getT } from '@/lib/server/lang'
import { currentUserId } from '@/lib/server/access'
import { logout } from '@/lib/server/login'
import { getSite } from '@/lib/server/site'
import { acceptInvite } from '@/lib/server/team'

export const generateMetadata = async () => ({ title: (await getT())('invite.title'), referrer: 'no-referrer' as const })

export default async function Invite({ params }: { params: Promise<{ site: string; token: string }> }) {
  const t = await getT()
  const { site: segment, token } = await params
  const site = await getSite(segment)
  if (!(await currentUserId())) redirect(`/app/login?next=${encodeURIComponent(`/app/invite/${token}`)}`)
  return (
    <main><EntryScene>
      <PlotOutline state="selected" className="size-16" />
      <h1 className="mt-4 text-[1.625rem] leading-[1.1] font-extrabold">{t('invite.join', { tenant: site.name })}</h1>
      <p className="mt-2 mb-6 text-ink-soft">{t('invite.help')}</p>
      <ActionForm action={acceptInvite}>
        <input type="hidden" name="token" value={token} />
        <SubmitButton block size="lg">{t('invite.accept')}</SubmitButton>
      </ActionForm>
      <form action={logout} className="mt-4"><Button type="submit" variant="quiet" className="-ml-3">{t('invite.otherNumber')}</Button></form>
    </EntryScene></main>
  )
}
