import { notFound } from 'next/navigation'
import { QuoteForm } from '@/components/quotes/quote-form'
import { PageTitle, PermissionDenied } from '@/components/ui/states'
import { staffPage } from '@/lib/server/access'
import { getT, pageTitle } from '@/lib/server/lang'
import { quoteStart } from '@/lib/server/quote-start'
import { getSite } from '@/lib/server/site'

export const generateMetadata = pageTitle('quotes.add')

export default async function NewQuote({ params, searchParams }: { params: Promise<{ site: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const t = await getT()
  const staff = await staffPage(await getSite((await params).site), ['owner', 'manager'])
  if (!staff) return <PermissionDenied />
  const q = await searchParams
  const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : undefined)
  const from = await quoteStart(staff, { enquiry: one(q.enquiry), replaces: one(q.from) })
  if (!from) notFound()
  return <><PageTitle title={t('quotes.add')} help={t(from.start.replaces ? 'quotes.replaceHelp' : 'quotes.addHelp')} /><QuoteForm {...from} /></>
}
