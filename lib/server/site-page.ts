import 'server-only'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { pageIsOpen, type SitePage } from '@/lib/domain/pages'
import { PROPERTY_TYPES } from '@/lib/domain/types'
import type { MessageKey } from '@/lib/i18n'
import { makeTicket } from './human'
import { getT } from './lang'
import { siteInfo } from './public'
import { getSite, requestHost } from './site'
import { pageMeta } from './website'

export type SitePageProps = { params: Promise<{ site: string }> }

/** What a menu page needs, or "not found" when the owner has switched it off or it has nothing on it. */
export async function openPage(params: SitePageProps['params'], page: SitePage) {
  const [t, site] = [await getT(), await getSite((await params).site)]
  const info = await siteInfo(site.tenantId)
  if (!pageIsOpen(page, { ...info, sells: site.sells }, true)) notFound()
  return { t, site, info }
}

export const metaFor = (page: SitePage, text: MessageKey) => async ({ params }: SitePageProps): Promise<Metadata> => {
  const [t, site] = [await getT(), await getSite((await params).site)]
  return pageMeta(site, { title: t(`pages.${page}`), description: t(text, { tenant: site.name }), path: `/${page}` })
}

/** Choices for the short form, in the visitor's language. */
export async function enquiryChoices({ t, info }: Awaited<ReturnType<typeof openPage>>) {
  return {
    ticket: makeTicket((await requestHost()) ?? ''),
    types: PROPERTY_TYPES.map((x) => ({ value: x, label: t(`type.${x}`) })),
    cities: info.cities.filter((c) => c.areas.length > 0).map((c) => ({ name: t.place(c), areas: c.areas.map((a) => ({ value: a.id, label: t.place(a) })) })),
  }
}
