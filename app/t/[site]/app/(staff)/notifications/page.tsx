import { PushSwitch } from '@/components/away/push'
import { PageTitle, PermissionDenied } from '@/components/ui/states'
import { staffPage } from '@/lib/server/access'
import { webPush } from '@/lib/server/env'
import { getT, pageTitle } from '@/lib/server/lang'
import { getSite } from '@/lib/server/site'

export const generateMetadata = pageTitle('nav.notify')

export default async function Notifications({ params }: { params: Promise<{ site: string }> }) {
  const t = await getT()
  const staff = await staffPage(await getSite((await params).site))
  if (!staff) return <PermissionDenied />
  const push = webPush()
  const isAgent = staff.membership.role === 'agent'
  return (
    <>
      <PageTitle title={t('nav.notify')} help={t('notify.help')} />
      <div className="card p-5">{push ? <PushSwitch publicKey={push.publicKey} /> : <p className="font-medium">{t('notify.notSetUp')}</p>}</div>
      <h2 className="mt-8 text-xl font-bold">{t('notify.what')}</h2>
      <ul className="mt-3 panel">{((isAgent ? ['lead', 'confirmed', 'soon', 'claim'] : ['booking', 'moved', 'duplicate', 'problem']) as 'lead'[]).map((k) => <li key={k} className="py-3">{t(`notify.for.${k}`)}</li>)}</ul>
      <p className="mt-4 text-ink-soft">{t('notify.quiet')}</p>
    </>
  )
}
