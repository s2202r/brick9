import Link from 'next/link'
import { PageTitle } from '@/components/ui/states'
import { getT, pageTitle } from '@/lib/server/lang'
import { placesAbove } from '@/lib/server/admin-reads'
import { ImportForm } from './import-form'

export const generateMetadata = pageTitle('admin.import')

export default async function Import() {
  const t = await getT()
  const countries = await placesAbove(['country'])
  return (
    <>
      <Link className="inline-flex min-h-11 items-center text-accent-text" href="/admin/locations">{t('common.back')}</Link>
      <PageTitle title={t('admin.import')} help={t('import.help')} />
      <ImportForm countries={countries.map((c) => ({ id: c.id, name: c.label }))} />
    </>
  )
}
