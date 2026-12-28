import { ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { z } from 'zod'
import { PlotOutline } from '@/components/plot/plot-outline'
import { PlotProgress } from '@/components/plot/plot-progress'
import type { Staff } from '@/lib/server/access'
import { getT } from '@/lib/server/lang'

const SERVICE = [['areas', '/app/settings/locations'], ['brand', '/app/settings/brand'], ['details', '/app/settings/public-page'], ['service', '/app/services'], ['serviceLive', '/app/services'], ['domain', '/app/settings/domain']] as const
const PROPERTY = [['areas', '/app/settings/locations'], ['brand', '/app/settings/brand'], ['details', '/app/settings/public-page'], ['plot', '/app/plots/new'], ['published', '/app/plots'], ['slots', '/app/settings/slots'], ['domain', '/app/settings/domain']] as const
const progress = z.object({ areas: z.boolean(), brand: z.boolean(), details: z.boolean(), plot: z.boolean(), published: z.boolean(), slots: z.boolean(), domain: z.boolean(), service: z.boolean(), serviceLive: z.boolean() })

/** What a new business still has to do before its own website is open. Goes away once its domain works. */
export async function SetupCard({ staff }: { staff: Staff }) {
  const t = await getT()
  const { data, error } = await staff.db.rpc('setup_progress', { p_tenant: staff.site.tenantId })
  if (error) throw new Error(error.message)
  const done = progress.parse(data)
  const steps: readonly (readonly [keyof typeof done, string])[] = staff.site.sells ? PROPERTY : SERVICE
  const n = steps.filter(([k]) => done[k]).length
  const next = steps.find(([k]) => !done[k])?.[0]
  return (
    <section className="mb-7">
      <div className="flex items-center gap-4">
        <PlotProgress done={n} total={steps.length} label={t('setup.progress', { done: n, total: steps.length })} />
        <div><h2 className="text-2xl leading-tight font-bold">{t('setup.title')}</h2><p className="tnum text-ink-soft" aria-hidden>{t('setup.progress', { done: n, total: steps.length })}</p></div>
      </div>
      <ol className="mt-3 panel">
        {steps.map(([k, href]) => (
          <li key={k}>
            <Link href={href} className="flex min-h-16 items-center gap-4 py-3 leading-snug">
              <PlotOutline state={done[k] ? 'done' : k === next ? 'selected' : 'empty'} className="size-10" />
              <span className="min-w-0 flex-1"><span className="block text-lg font-semibold">{t(`setup.${k}`)}<span className="sr-only">: {t(done[k] ? 'plots.stepDone' : 'plots.stepLeft')}</span></span><span className="block text-ink-soft">{t(`setup.${k}Help`)}</span></span>
              <ChevronRight className="shrink-0 text-ink-soft" aria-hidden />
            </Link>
          </li>
        ))}
      </ol>
    </section>
  )
}
