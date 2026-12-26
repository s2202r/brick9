import Link from 'next/link'
import { Legal, legalMeta } from '@/components/public/legal'
import { Button } from '@/components/ui/button'
import { getT } from '@/lib/server/lang'

type Props = { params: Promise<{ site: string }> }
export const generateMetadata = async ({ params }: Props) => legalMeta((await params).site, 'privacy', '/privacy')

export default async function Page({ params }: Props) {
  return <Legal segment={(await params).site} name="privacy">
    <Button asChild size="lg" className="mt-6"><Link href="/privacy/request">{(await getT())('ask.open')}</Link></Button>
  </Legal>
}
