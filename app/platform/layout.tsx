import type { Metadata } from 'next'
import { SceneProvider } from '@/components/art/scene'
import { DEFAULT_ACCENT, themeCss } from '@/lib/domain/theme'
import { platformName } from '@/lib/server/platform'
import { platformLook } from '@/lib/server/public'

export const dynamic = 'force-dynamic'
// Which pages search engines may keep is decided in proxy.ts.
export const generateMetadata = async (): Promise<Metadata> => ({ title: { default: await platformName(), template: `%s | ${await platformName()}` }, icons: { icon: `/mark?v=${(await platformLook()).version}` } })

export default async function PlatformLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: themeCss((await platformLook()).accent ?? DEFAULT_ACCENT) }} />
      <SceneProvider scene={(await platformLook()).scene}>{children}</SceneProvider>
    </>
  )
}
