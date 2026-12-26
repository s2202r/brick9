import type { Metadata } from 'next'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { CheckField } from '@/components/forms/field'
import { PlotOutline } from '@/components/plot/plot-outline'
import { Button } from '@/components/ui/button'
import { Sheet } from '@/components/ui/sheet'
import { t } from '@/lib/i18n'
import { agreement, buyerVisit } from '@/lib/server/buyer'
import { confirmVisit, seenBefore } from '@/lib/server/buyer-actions'
import { readDevice } from '@/lib/server/device'
import { getSite } from '@/lib/server/site'

/** The address is the buyer's key, so it is kept out of search and out of other sites' logs. */
export const metadata: Metadata = { title: t('buyer.title'), robots: { index: false, follow: false }, referrer: 'no-referrer' }

export default async function BuyerPage({ params }: { params: Promise<{ site: string; token: string }> }) {
  const { site: segment, token } = await params
  const site = await getSite(segment)
  const v = await buyerVisit(site.tenantId, token, await readDevice())
  const call = site.contactPhone && <p className="mt-8"><a className="inline-flex min-h-11 items-center font-semibold text-accent-text underline" href={`tel:${site.contactPhone}`}>{t('buyer.question')}: {site.contactPhone}</a></p>
  const note = (title: string, help?: string) => (
    <main className="mx-auto max-w-md px-4 py-12">
      <p className="mb-6 text-lg font-bold">{site.name}</p>
      <h1 className="text-3xl leading-tight font-bold">{title}</h1>
      {help && <p className="mt-2 text-ink-soft">{help}</p>}
      {call}
    </main>
  )
  if (!v) return note(t('buyer.title'), t('buyer.invalid'))
  if (['cancelled', 'no_show', 'completed'].includes(v.status)) return note(t('buyer.title'), t('buyer.ended'))
  if (v.seen) return note(t('buyer.title'), t('buyer.seenDone', { tenant: site.name }))
  const { lines, consent } = agreement(v, site, t)
  const done = v.confirmed
  if (!done && v.expired) return note(t('buyer.title'), t('buyer.expired'))

  return (
    <main className="mx-auto max-w-md px-4 pt-8 pb-16">
      <p className="mb-4 text-lg font-bold">{site.name}</p>
      <h1 className="text-3xl leading-tight font-bold">{t(done ? 'buyer.done' : 'buyer.title')}</h1>
      {done && <p className="mt-2 font-medium text-success">{t('buyer.doneHelp')}</p>}
      <p className="mt-5 text-lg">{lines[0]}</p>
      <ul className="mt-4 divide-y divide-line border-y border-line">
        {v.plots.map((p, i) => <li key={p.id} className="flex items-center gap-4 py-3"><PlotOutline state={done ? 'done' : 'selected'} label={p.size < 10_000 ? String(Math.round(p.size)) : undefined} /><span className="tnum font-medium">{lines[i + 1]}</span></li>)}
      </ul>
      <p className="mt-4">{lines.at(-1)}</p>
      <p className="mt-3 text-ink-soft">{t('buyer.advice')}</p>
      {!done && (
        <>
          <ActionForm action={confirmVisit} className="mt-6 space-y-4">
            <input type="hidden" name="token" value={token} />
            <CheckField name="agree" label={<>{t('buyer.agree')} {consent}</>} />
            <SubmitButton block size="lg">{t('buyer.confirm')}</SubmitButton>
          </ActionForm>
          <div className="mt-3">
            <Sheet title={t('buyer.whichSeen')} trigger={<Button variant="secondary" block>{t('buyer.seen')}</Button>}>
              <ActionForm action={seenBefore} className="space-y-3">
                <input type="hidden" name="token" value={token} />
                {v.plots.map((p) => <CheckField key={p.id} name="plots" value={p.id} label={`${p.code.toUpperCase()}, ${p.area}`} defaultChecked={v.plots.length === 1} />)}
                <SubmitButton block size="lg">{t('buyer.sendSeen')}</SubmitButton>
              </ActionForm>
            </Sheet>
          </div>
        </>
      )}
      {call}
    </main>
  )
}
