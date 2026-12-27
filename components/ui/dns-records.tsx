import type { DnsRecord } from '@/lib/domain/domains'
import { getT } from '@/lib/server/lang'
import { CopyText } from './copy-text'

/** The lines to add where the domain was bought. */
export async function DnsRecords({ records }: { records: DnsRecord[] }) {
  const t = await getT()
  return (
    <>
      <p className="mt-2 text-ink-soft">{t('domain.steps')}</p>
      <ol className="mt-3 space-y-3">
        {records.map((r) => (
          <li key={r.type + r.name + r.value} className="rounded-md bg-sunken p-3">
            <dl className="grid grid-cols-[auto_1fr_auto] items-center gap-x-4 gap-y-1">
              <dt className="text-ink-soft">{t('domain.type')}</dt><dd className="col-span-2 font-semibold">{r.type}</dd>
              <dt className="text-ink-soft">{t('domain.name')}</dt><dd className="font-semibold break-all">{r.name}</dd><CopyText text={r.name} />
              <dt className="text-ink-soft">{t('domain.value')}</dt><dd className="font-semibold break-all">{r.value}</dd><CopyText text={r.value} />
            </dl>
          </li>
        ))}
      </ol>
    </>
  )
}
