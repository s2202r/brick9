import { LoginForm } from '@/components/forms/login-form'
import { PlotScene } from '@/components/plot/plot-scene'
import { LanguagePicker } from '@/components/ui/language'
import { getT, pageTitle } from '@/lib/server/lang'
import { getSite } from '@/lib/server/site'

export const generateMetadata = pageTitle('login.title')

export default async function Login({ params, searchParams }: { params: Promise<{ site: string }>; searchParams: Promise<{ next?: string }> }) {
  const t = await getT()
  const site = await getSite((await params).site)
  const { next } = await searchParams
  return (
    <main className="relative mx-auto max-w-md pb-10 lg:pt-10">
      <PlotScene animate frontM={12} depthM={14} roadM={6} scenery={site.scenery} labels={{ front: '', depth: '', road: null, alt: '' }} className="h-[34dvh] min-h-52 w-full lg:rounded-t-xl" />
      <LanguagePicker className="absolute top-4 right-4 shadow-lift lg:top-14" />
      <div className="card relative mx-3 -mt-10 rounded-xl p-6 shadow-lift">
        <p className="font-semibold text-accent-text">{site.name}</p>
        <h1 className="mb-6 text-[2.125rem] leading-[1.1] font-extrabold">{t('login.title')}</h1>
        <LoginForm next={typeof next === 'string' ? next : undefined} />
        <p className="mt-6 text-base text-ink-soft">{t('login.inviteOnly')}</p>
      </div>
    </main>
  )
}
