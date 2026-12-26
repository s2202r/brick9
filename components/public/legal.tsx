import type { MessageKey } from '@/lib/i18n'
import { getT } from '@/lib/server/lang'
import { siteInfo } from '@/lib/server/public'
import { getSite } from '@/lib/server/site'

/** Plain statements of what the site really does. A lawyer still has to read them before a tenant goes live. */
export async function Legal({ segment, title, parts, children }: { segment: string; title: MessageKey; parts: MessageKey[]; children?: React.ReactNode }) {
  const t = await getT()
  const site = await getSite(segment)
  const info = await siteInfo(site.tenantId)
  const values = { tenant: info.legalName || site.name, contact: [site.contactPhone, info.email].filter(Boolean).join(', ') || site.name }
  return (
    <div className="mx-auto max-w-2xl px-4 pt-8">
      <h1 className="text-[2.125rem] leading-[1.1] font-extrabold lg:text-5xl">{t(title)}</h1>
      <div className="mt-5 space-y-4 text-lg">{parts.map((key) => <p key={key}>{t(key, values)}</p>)}</div>
      {children}
    </div>
  )
}
