import { notFound } from 'next/navigation'
import { Legal, legalMeta } from '@/components/public/legal'
import { isPolicy, policyPath } from '@/lib/domain/policies'

type Props = { params: Promise<{ site: string; doc: string }> }
async function read(params: Props['params']) {
  const { site, doc } = await params
  if (!isPolicy('site', doc) || policyPath(doc) !== `/policies/${doc}`) notFound()
  return { site, doc }
}
export async function generateMetadata({ params }: Props) {
  const { site, doc } = await read(params)
  return legalMeta(site, doc, policyPath(doc))
}

export default async function Page({ params }: Props) {
  const { site, doc } = await read(params)
  return <Legal segment={site} name={doc} />
}
