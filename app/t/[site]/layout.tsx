import type { Metadata } from 'next'
import { SceneProvider } from '@/components/art/scene'
import { themeCss } from '@/lib/domain/theme'
import { fillTemplate } from '@/lib/domain/template'
import { siteInfo } from '@/lib/server/public'
import { getSite } from '@/lib/server/site'

type Props = { children: React.ReactNode; params: Promise<{ site: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const site = await getSite((await params).site)
  const { assetVersion: v } = await siteInfo(site.tenantId)
  const title = fillTemplate(site.homeTitle ?? '{brand}', { brand: site.name, city: site.defaultCity })
  return { title: { default: title, template: `%s | ${site.name}` }, icons: { icon: `/app-icon/192?v=${v}`, apple: `/app-icon/180?v=${v}` } }
}

export default async function SiteLayout({ children, params }: Props) {
  const site = await getSite((await params).site)
  return (
    <>
      {/* themeCss only ever emits #rrggbb values it has computed */}
      <style dangerouslySetInnerHTML={{ __html: themeCss(site.accent) }} />
      <SceneProvider scene={(await siteInfo(site.tenantId)).scene}>{children}</SceneProvider>
    </>
  )
}
