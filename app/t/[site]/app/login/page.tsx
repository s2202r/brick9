import { LoginForm } from '@/components/forms/login-form'
import { PlotOutline } from '@/components/plot/plot-outline'
import { t } from '@/lib/i18n'
import { getSite } from '@/lib/server/site'

export const metadata = { title: t('login.title') }

export default async function Login({ params, searchParams }: { params: Promise<{ site: string }>; searchParams: Promise<{ next?: string }> }) {
  const site = await getSite((await params).site)
  const { next } = await searchParams
  return (
    <main className="mx-auto max-w-sm px-4 pt-14 pb-10">
      <PlotOutline state="selected" className="size-16" />
      <p className="mt-4 text-xl font-bold">{site.name}</p>
      <h1 className="mb-6 text-3xl leading-tight font-bold">{t('login.title')}</h1>
      <LoginForm next={typeof next === 'string' ? next : undefined} />
      <p className="mt-6 text-base text-ink-soft">{t('login.inviteOnly')}</p>
    </main>
  )
}
