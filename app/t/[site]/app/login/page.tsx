import { redirect } from 'next/navigation'
import { LoginForm } from '@/components/forms/login-form'
import { Hologram } from '@/components/art/hologram'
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
    <main className="relative isolate flex min-h-dvh flex-col justify-end bg-night px-3 pt-40 pb-6 lg:items-center lg:justify-center lg:py-16">
      <Hologram type="project" code={site.name} className="absolute inset-x-0 top-0 -z-10 h-[52dvh] w-full lg:h-full" />
      <div className="absolute top-4 right-4 flex gap-2"><ModeButton className="shadow-lift" /><LanguagePicker className="shadow-lift" /></div>
      <div className="card lit w-full max-w-md rounded-xl p-6 shadow-lift sm:p-8 max-lg:mx-auto">
        <p className="font-semibold text-accent-text">{site.name}</p>
        <h1 className="mb-6 text-[1.625rem] leading-[1.1] font-extrabold">{t('login.title')}</h1>
        <LoginForm ways={await loginWays()} next={typeof next === 'string' ? next : undefined} />
        <div className="mt-6 space-y-2 text-base text-ink-soft"><p>{t('login.owner')}</p><p>{t('login.inviteOnly')}</p></div>
      </div>
    </main>
  )
}
