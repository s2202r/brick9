import { InstallButton } from '@/components/ui/install'
import { PageTitle } from '@/components/ui/states'
import { getT, pageTitle } from '@/lib/server/lang'

export const generateMetadata = pageTitle('nav.install')

export default async function Install() {
  const t = await getT()
  return (
    <>
      <PageTitle title={t('nav.install')} help={t('install.help')} />
      <InstallButton />
      {([['install.android', ['install.android1', 'install.android2']], ['install.iphone', ['install.ios1', 'install.ios2', 'install.ios3']]] as const).map(([title, steps]) => (
        <section key={title} className="mt-6">
          <h2 className="text-xl font-bold">{t(title)}</h2>
          <ol className="mt-2 list-decimal space-y-2 pl-6 marker:font-bold marker:text-accent-text">{steps.map((s) => <li key={s}>{t(s)}</li>)}</ol>
        </section>
      ))}
    </>
  )
}
