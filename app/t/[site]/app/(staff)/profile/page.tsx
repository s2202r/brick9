import { Model, type ModelName } from '@/components/art/model'
import { Skyline } from '@/components/art/skyline'
import { ExternalLink } from 'lucide-react'
import Link from 'next/link'
import { LogoutButton } from '@/components/away/logout'
import { OwnLogin } from '@/components/away/own-login'
import { menuFor } from '@/components/away/staff-menu'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { ModeButton } from '@/components/ui/mode'
import { LanguagePicker } from '@/components/ui/language'
import { PermissionDenied } from '@/components/ui/states'
import { originOf } from '@/lib/server/env'
import { platformAddress } from '@/lib/server/platform'
import { getT, pageTitle } from '@/lib/server/lang'
import { staffPage } from '@/lib/server/access'
import { getSite } from '@/lib/server/site'

const GROUP_MODEL: Record<string, ModelName> = { 'menu.groupWork': 'project', 'menu.groupTeam': 'office', 'menu.groupWebsite': 'shop', 'menu.groupAccount': 'room' }

export const generateMetadata = pageTitle('nav.menu')

export default async function Profile({ params }: { params: Promise<{ site: string }> }) {
  const t = await getT()
  const site = await getSite((await params).site)
  const staff = await staffPage(site)
  if (!staff) return <PermissionDenied />
  const { role } = staff.membership
  return (
    <>
      <div className="wide-page card lit sky skyline-veil relative isolate mb-8 flex min-h-40 flex-wrap items-center gap-4 overflow-hidden rounded-xl p-5 text-on-night lg:min-h-52 lg:p-8">
        <Skyline name={site.name} className="absolute inset-x-0 bottom-0 -z-20 h-full w-full" />
        <Avatar name={staff.membership.display_name} className="size-16 text-2xl" />
        <div className="min-w-0 flex-1 basis-40"><h1 className="text-[1.375rem] leading-tight font-extrabold">{staff.membership.display_name}</h1><p className="text-on-night-soft">{t(`role.${staff.membership.role}`)} · {site.name}</p></div>
        <Button asChild variant="secondary"><a href="/" target="_blank" rel="noreferrer"><ExternalLink />{t('page.open')}</a></Button>
      </div>
      <div className="mb-10 space-y-9">
        {menuFor(role, site.sells !== null).map((g) => (
          <section key={g.title}>
            <div className="stage relative mb-3 flex h-28 items-center overflow-hidden rounded-xl border border-line px-5 lg:h-32 lg:px-8"><Model name={GROUP_MODEL[g.title] ?? 'office'} className="float absolute right-2 -bottom-6 h-40 w-auto lg:right-10 lg:h-48" /><h2 className="relative text-2xl font-extrabold text-on-night lg:text-3xl">{t(g.title)}</h2></div>
            <ul className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
              {g.items.map(({ href, label, help, Icon }) => (
                <li key={href}>
                  <Link href={href} className="card lift press flex h-full min-h-18 items-center gap-4 p-4 leading-snug">
                    <span className="grid size-12 shrink-0 place-items-center rounded-md bg-accent-soft text-accent-text"><Icon className="size-6" aria-hidden /></span>
                    <span className="min-w-0"><span className="block text-lg font-semibold">{t(label)}</span><span className="block text-ink-soft">{t(help)}</span></span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <OwnLogin />
      <div className="mb-8 flex flex-wrap items-center justify-between gap-3"><p className="text-ink-soft">{t('lang.help')}</p><span className="flex flex-wrap gap-2"><LanguagePicker /><ModeButton words /></span></div>
      <p className="mb-8"><a href={`${originOf((await platformAddress())!)}/policies/code-of-conduct`} className="inline-flex min-h-11 items-center font-medium text-accent-text underline underline-offset-4">{t('policy.staff')}</a></p>
      <LogoutButton />
    </>
  )
}
