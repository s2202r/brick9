import { EntryScene } from '@/components/art/entry-scene'
import { redirect } from 'next/navigation'
import { LoginForm } from '@/components/forms/login-form'
import { ModeButton } from '@/components/ui/mode'
import { LanguagePicker } from '@/components/ui/language'
import { safeNextPath } from '@/lib/domain/host'
import { currentUserId } from '@/lib/server/access'
import { loginWays } from '@/lib/server/integrations'
import { getT, pageTitle } from '@/lib/server/lang'
import { getSite } from '@/lib/server/site'

export const generateMetadata = pageTitle('login.title')

export default async function Login({ params, searchParams }: { params: Promise<{ site: string }>; searchParams: Promise<{ next?: string }> }) {
  const t = await getT()
  const site = await getSite((await params).site)
  const { next } = await searchParams
  if (await currentUserId()) redirect(safeNextPath(next, '/app'))
  return (
    <main><EntryScene corner={<><ModeButton className="shadow-lift" /><LanguagePicker className="shadow-lift" /></>}>
        <p className="font-semibold text-accent-text">{site.name}</p>
        <h1 className="mb-6 text-[1.625rem] leading-[1.1] font-extrabold">{t('login.title')}</h1>
        <LoginForm ways={await loginWays()} next={typeof next === 'string' ? next : undefined} />
        <div className="mt-6 space-y-2 text-base text-ink-soft"><p>{t('login.owner')}</p><p>{t('login.inviteOnly')}</p></div>
    </EntryScene></main>
  )
}
