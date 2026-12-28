import { PageHead } from '@/components/public/page-head'
import type { Metadata } from 'next'
import { Mail, MessageCircle, Phone } from 'lucide-react'
import { Model } from '@/components/art/model'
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
    <>
      <PageHead title={t('site.contact')} text={t('site.contactHelp', { tenant: site.name })} />
      <div className="mx-auto max-w-7xl px-4 pt-8 lg:px-8 lg:pt-14">
        <div className="card grid overflow-hidden rounded-xl lg:grid-cols-[1.1fr_1fr]">
          <div className="stage relative h-52 overflow-hidden sm:h-64 lg:h-auto lg:min-h-[26rem]"><Model name="office" className="absolute inset-0 size-full p-3" /></div>
          <div className="flex flex-col justify-center gap-3 p-5 sm:p-8 lg:p-12">
            {(info.legalName || info.address) && <address className="mb-3 text-lg not-italic"><span className="wide block text-2xl leading-tight font-bold">{info.legalName || site.name}</span><span className="mt-1 block whitespace-pre-line text-ink-soft">{info.address}</span></address>}
            {site.contactPhone && <Button asChild size="lg" block><a href={`tel:${site.contactPhone}`}><Phone />{site.contactPhone}</a></Button>}
            {info.whatsapp && <Button asChild size="lg" variant="secondary" block><a href={whatsappLink(info.whatsapp)} rel="noreferrer"><MessageCircle />WhatsApp</a></Button>}
            {info.email && <Button asChild size="lg" variant="secondary" block className="break-all"><a href={`mailto:${info.email}`}><Mail />{info.email}</a></Button>}
          </div>
        </div>
      </div>
    </>
  )
}
