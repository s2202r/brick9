import { PageHead } from '@/components/public/page-head'
import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { BusinessForm } from '@/components/platform/business-form'
import { Button } from '@/components/ui/button'
import { StaffWords } from '@/components/ui/staff-words'
import { currentUserId } from '@/lib/server/access'
import { dealerPattern } from '@/lib/server/dealer-address'
import { originOf } from '@/lib/server/env'
import { getT, pageTitle } from '@/lib/server/lang'
import { leave } from '@/lib/server/signup'
import { sessionClient } from '@/lib/server/supabase'

export const generateMetadata = pageTitle('signup.title')

const mine = z.array(z.object({ name: z.string(), host: z.string().nullable(), role: z.enum(['owner', 'manager', 'agent']), status: z.enum(['onboarding', 'active', 'suspended']) }))

export default async function Onboarding({ searchParams }: { searchParams: Promise<{ new?: string }> }) {
  const t = await getT()
  if (!(await currentUserId())) redirect('/signup')
  const db = await sessionClient()
  const [{ data, error }, { data: claims }] = await Promise.all([db.rpc('my_tenants'), db.auth.getClaims()])
  if (error) throw new Error(error.message)
  const tenants = mine.parse(data)
  const asking = tenants.length === 0 || (await searchParams).new !== undefined
  const out = <form action={leave}><Button type="submit" variant="quiet" className="-ml-3">{t('profile.logout')}</Button></form>
  if (asking) {
    const trades = await db.from('trades').select('id, name_en, name_hi').eq('is_active', true).order('sort_order').order('name_en')
    if (trades.error) throw new Error(trades.error.message)
    return (
      <><PageHead title={t('signup.about')} /><div className="mx-auto max-w-md px-4 pt-8">
        <StaffWords><BusinessForm trades={trades.data.map((x) => ({ id: x.id, label: t.place(x) }))} address={await dealerPattern()} phone={claims?.claims.phone ? `+${claims.claims.phone}` : ''} /></StaffWords>
        <div className="mt-6">{out}</div>
      </div></>
    )
  }
  return (
    <>
      <PageHead title={t('signup.ready')} text={`${t('signup.readyHelp')} ${t('signup.soon')}`} />
      <div className="mx-auto max-w-xl px-4 pt-8">
      <ul className="space-y-4">
        {tenants.map((b) => (
          <li key={b.host ?? b.name} className="card rounded-xl p-5 shadow-soft">
            <h2 className="text-2xl leading-tight font-bold">{b.name}</h2>
            <p className="mt-1 break-all text-ink-soft">{b.host} · {t(`role.${b.role}`)}</p>
            {b.host && <Button asChild size="lg" block className="mt-4"><a href={`${originOf(b.host)}/app`}>{t('signup.openApp')}<ArrowRight aria-hidden /></a></Button>}
          </li>
        ))}
      </ul>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3"><Link href="/onboarding?new" className="inline-flex min-h-11 items-center font-medium text-accent-text underline underline-offset-4">{t('signup.another')}</Link>{out}</div>
      </div>
    </>
  )
}
