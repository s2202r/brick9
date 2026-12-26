import { Legal, legalMeta } from '@/components/public/legal'

type Props = { params: Promise<{ site: string }> }
export const generateMetadata = async ({ params }: Props) => legalMeta((await params).site, 'terms', '/terms')

export default async function Page({ params }: Props) {
  return <Legal segment={(await params).site} name="terms" />
}
