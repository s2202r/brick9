import { notFound, redirect } from 'next/navigation'
import { QuoteForm } from '@/components/quotes/quote-form'
import { PageTitle, PermissionDenied } from '@/components/ui/states'
import { staffPage } from '@/lib/server/access'
import { getT, pageTitle } from '@/lib/server/lang'
import { quoteStart } from '@/lib/server/quote-start'
import { getSite } from '@/lib/server/site'

export const generateMetadata = pageTitle('quotes.edit')

export default async function EditQuote({ params }: { params: Promise<{ site: string; id: string }> }) {
  const t = await getT()
  const { site, id } = await params
  const staff = await staffPage(await getSite(site), ['owner', 'manager'])
  if (!staff) return <PermissionDenied />
  const from = await quoteStart(staff, { quote: id })
  if (!from?.start.quote) notFound()
  const { data } = await staff.db.from('quotes').select('status').eq('tenant_id', staff.site.tenantId).eq('id', id).single()
  if (data?.status !== 'draft') redirect(`/app/quotes/${id}`)
  return <><PageTitle title={t('quotes.edit')} help={t('quotes.addHelp')} /><QuoteForm {...from} /></>
}
