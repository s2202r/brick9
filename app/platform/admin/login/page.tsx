import { LoginForm } from '@/components/forms/login-form'
import { t } from '@/lib/i18n'
import { platformName } from '@/lib/server/env'

export const metadata = { title: t('admin.login') }

export default async function AdminLogin({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams
  return (
    <main data-theme="staff" className="mx-auto min-h-dvh max-w-sm px-4 pt-14">
      <p className="text-xl font-bold">{platformName()}</p>
      <h1 className="mb-6 text-3xl leading-tight font-bold">{t('admin.login')}</h1>
      <LoginForm next={typeof next === 'string' ? next : undefined} />
    </main>
  )
}
