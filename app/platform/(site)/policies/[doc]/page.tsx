import { notFound } from 'next/navigation'
import { PlatformPolicy } from '@/components/platform/policy'
import { isPolicy, policyPath } from '@/lib/domain/policies'
import { getT } from '@/lib/server/lang'

type Props = { params: Promise<{ doc: string }> }
async function read(params: Props['params']) {
  const { doc } = await params
  if (!isPolicy('platform', doc) || policyPath(doc) !== `/policies/${doc}`) notFound()
  return doc
}
export const generateMetadata = async ({ params }: Props) => ({ title: (await getT())(`policy.${await read(params)}`) })

export default async function Page({ params }: Props) {
  return <PlatformPolicy name={await read(params)} />
}
