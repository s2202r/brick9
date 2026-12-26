import Link from 'next/link'
import { PlotOutline } from '@/components/plot/plot-outline'
import { PlotScene } from '@/components/plot/plot-scene'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { EmptyState, PageTitle, PermissionDenied } from '@/components/ui/states'
import { formatPriceShort } from '@/lib/domain/money'
import { localDate, showDate } from '@/lib/domain/time'
import { getT, pageTitle } from '@/lib/server/lang'
import { staffPage } from '@/lib/server/access'
import { getSite } from '@/lib/server/site'
import { timeZoneOf } from '@/lib/server/time'
import { cn } from '@/lib/utils'

export const generateMetadata = pageTitle('nav.plots')

export default async function Plots({ params }: { params: Promise<{ site: string }> }) {
  const t = await getT()
  const site = await getSite((await params).site)
  const staff = await staffPage(site)
  if (!staff) return <PermissionDenied />
  const { data, error } = await staff.db.from('plots')
    .select('id, code, size_entered, price_paise, status, front_m, depth_m, road_width_m, land_units(name_en, name_hi), locations(name_en, name_hi, parent:parent_id(name_en, name_hi))')
    .eq('tenant_id', site.tenantId).order('created_at', { ascending: false }).limit(200)
  if (error) throw new Error(error.message)
  const media = await staff.db.from('plot_media').select('plot_id, path').eq('tenant_id', site.tenantId).eq('kind', 'photo').in('plot_id', data.map((p) => p.id)).order('sort_order')
  if (media.error) throw new Error(media.error.message)
  // Agents are not told how long a listing is paid for; for them this is empty.
  const periods = await staff.db.from('listing_periods').select('plot_id, ends_at').eq('tenant_id', site.tenantId).is('ended_at', null).gt('ends_at', new Date().toISOString()).order('ends_at').limit(1000)
  if (periods.error) throw new Error(periods.error.message)
  const until = new Map(periods.data.map((p) => [p.plot_id, p.ends_at]))
  const zone = await timeZoneOf(site.tenantId)
  const soon = new Date(new Date().getTime() + 5 * 86_400_000).toISOString()
  const first = new Map(media.data.toReversed().map((m) => [m.plot_id, m.path]))
  const signed = first.size > 0 ? (await staff.db.storage.from('plot-media').createSignedUrls([...first.values()], 600)).data ?? [] : []
  const covers = new Map([...first].flatMap(([plot, path]) => { const url = signed.find((x) => x.path === path)?.signedUrl; return url ? [[plot, url] as const] : [] }))
  const add = staff.membership.role !== 'agent' && <Button asChild><Link href="/app/plots/new">{t('plots.add')}</Link></Button>
  const words = { lakh: t('unit.lakh'), crore: t('unit.crore') }
  return (
    <>
      <PageTitle title={t('nav.plots')} action={data.length > 0 && add} />
      {data.length === 0 && <EmptyState title={t('plots.empty')} help={t(add ? 'plots.emptyHelp' : 'plots.emptyAgent')} action={add} />}
      <ul className="grid gap-4 sm:grid-cols-2">
        {data.map((p) => {
          const photo = covers.get(p.id)
          return (
            <li key={p.id} className="[contain-intrinsic-size:auto_20rem] [content-visibility:auto]">
              <Link href={`/app/plots/${p.id}`} className="card press block overflow-hidden">
                <span className="relative block aspect-[16/10] overflow-hidden bg-sunken">
                  {/* Signed links change every time, so the image optimiser could never reuse them. */}
                  
                  {photo ? <img src={photo} alt="" loading="lazy" className="size-full object-cover" />
                    : p.front_m && p.depth_m ? <PlotScene frontM={p.front_m} depthM={p.depth_m} roadM={p.road_width_m} scenery={site.scenery} labels={{ front: '', depth: '', road: null, alt: '' }} className="size-full" />
                      : <span className="survey grid size-full place-items-center text-ink"><PlotOutline className="size-24" state="selected" /></span>}
                  <Chip tone={p.status === 'published' ? 'success' : 'neutral'} className={cn('absolute top-3 left-3 font-semibold shadow-soft', p.status !== 'published' && 'bg-surface')}>{t(`plotStatus.${p.status}`)}</Chip>
                </span>
                <span className="block p-4 leading-snug">
                  <span className="flex items-baseline justify-between gap-3"><span className="tnum wide text-2xl font-extrabold">{formatPriceShort(p.price_paise, words)}</span><span className="shrink-0 font-medium text-ink-soft">{p.code.toUpperCase()}</span></span>
                  <span className="tnum mt-1 block font-semibold">{p.size_entered.toLocaleString('en-IN')} {t.place(p.land_units)}</span>
                  <span className="block text-ink-soft">{t.place(p.locations)}, {t.place(p.locations?.parent)}</span>
                  {p.status === 'published' && until.has(p.id) && <span className={cn('mt-1 block', until.get(p.id)! < soon ? 'font-semibold text-warning' : 'text-ink-soft')}>{t('plots.liveUntil', { date: showDate(localDate(new Date(until.get(p.id)!), zone), t.lang) })}</span>}
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </>
  )
}
