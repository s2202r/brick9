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
    <main className="mx-auto min-h-dvh max-w-sm px-4 pt-14">
      <p className="text-xl font-bold">{await platformName()}</p>
      <h1 className="mb-6 text-3xl leading-tight font-bold">{t('admin.login')}</h1>
      <LoginForm ways={await loginWays()} next={typeof next === 'string' ? next : undefined} />
    </main>
  )
}
