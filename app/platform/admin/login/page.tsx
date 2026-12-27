import { EntryScene } from '@/components/art/entry-scene'
import { redirect } from 'next/navigation'
import { LoginForm } from '@/components/forms/login-form'
import { safeNextPath } from '@/lib/domain/host'
import { currentUserId } from '@/lib/server/access'
import { loginWays } from '@/lib/server/integrations'
import { getT, pageTitle } from '@/lib/server/lang'
import { platformName } from '@/lib/server/platform'

export const generateMetadata = pageTitle('admin.login')

export default async function AdminLogin({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const t = await getT()
  const { next } = await searchParams
  if (await currentUserId()) redirect(safeNextPath(next, '/admin'))
  return (
    <main><EntryScene>
      <p className="font-semibold text-accent-text">{await platformName()}</p>
      <h1 className="mb-6 text-[1.625rem] leading-[1.1] font-extrabold">{t('admin.login')}</h1>
      <LoginForm ways={await loginWays()} next={typeof next === 'string' ? next : undefined} />
    </EntryScene></main>
  )
}
