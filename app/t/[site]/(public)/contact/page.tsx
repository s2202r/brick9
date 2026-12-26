import type { Metadata } from 'next'
import { Mail, MessageCircle, Phone } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { getT } from '@/lib/server/lang'
import { siteInfo } from '@/lib/server/public'
import { getSite } from '@/lib/server/site'
import { pageMeta, whatsappLink } from '@/lib/server/website'

type Props = { params: Promise<{ site: string }> }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [t, site] = [await getT(), await getSite((await params).site)]
  return pageMeta(site, { title: t('site.contact'), description: t('site.description', { tenant: site.name }), path: '/contact' })
}

export default async function Contact({ params }: Props) {
  const t = await getT()
  const site = await getSite((await params).site)
  const info = await siteInfo(site.tenantId)
  return (
    <div className="mx-auto max-w-xl px-4 pt-8">
      <h1 className="text-[1.625rem] leading-[1.1] font-extrabold lg:text-5xl">{t('site.contact')}</h1>
      <p className="mt-3 text-lg text-ink-soft">{t('site.contactHelp', { tenant: site.name })}</p>
      <div className="mt-6 grid gap-3">
        {site.contactPhone && <Button asChild size="lg" block><a href={`tel:${site.contactPhone}`}><Phone />{site.contactPhone}</a></Button>}
        {info.whatsapp && <Button asChild size="lg" variant="secondary" block><a href={whatsappLink(info.whatsapp)} rel="noreferrer"><MessageCircle />WhatsApp</a></Button>}
        {info.email && <Button asChild size="lg" variant="secondary" block className="break-all"><a href={`mailto:${info.email}`}><Mail />{info.email}</a></Button>}
      </div>
      {(info.legalName || info.address) && <address className="mt-8 text-lg not-italic"><span className="block font-semibold">{info.legalName || site.name}</span><span className="block whitespace-pre-line text-ink-soft">{info.address}</span></address>}
    </div>
  )
}
