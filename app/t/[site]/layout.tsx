import type { Metadata } from 'next'
import { themeCss } from '@/lib/domain/theme'
import { fillTemplate } from '@/lib/domain/template'
import { getSite } from '@/lib/server/site'

type Props = { children: React.ReactNode; params: Promise<{ site: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const site = await getSite((await params).site)
  const title = fillTemplate(site.homeTitle ?? '{brand}', { brand: site.name, city: site.defaultCity })
  return { title: { default: title, template: `%s | ${site.name}` }, manifest: '/manifest.webmanifest', icons: { icon: '/app-icon/192', apple: '/app-icon/180' }, appleWebApp: { capable: true, title: site.name } }
}

export default async function SiteLayout({ children, params }: Props) {
  const site = await getSite((await params).site)
  return (
    <>
      {/* themeCss only ever emits #rrggbb values it has computed */}
      <style dangerouslySetInnerHTML={{ __html: themeCss(site.accent) }} />
      {children}
    </>
  )
}
