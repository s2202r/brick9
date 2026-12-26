import { notFound } from 'next/navigation'
import { CalendarCheck, IndianRupee, MapPin, Phone, Plus, User, Users } from 'lucide-react'
import { PlotOutline } from '@/components/plot/plot-outline'
import { BottomNav } from '@/components/ui/bottom-nav'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { getT } from '@/lib/server/lang'
import { designPreviewEnabled } from '@/lib/server/env'
import { getSite } from '@/lib/server/site'
import { sampleToday as day } from '@/tests/fixtures/design'

export default async function TodayDesign({ params }: { params: Promise<{ site: string }> }) {
  const t = await getT()
  if (!designPreviewEnabled()) notFound()
  const site = await getSite((await params).site)
  const nav = [
    { href: '/app', label: t('nav.today'), icon: <CalendarCheck /> },
    { href: '/app/leads', label: t('nav.leads'), icon: <Users /> },
    { href: '/app/leads/new', label: t('nav.add'), icon: <Plus />, primary: true },
    { href: '/app/commission', label: t('nav.commission'), icon: <IndianRupee /> },
    { href: '/app/profile', label: t('nav.profile'), icon: <User /> },
  ]
  return (
    <div data-theme="staff" className="min-h-dvh pb-28 lg:pb-10 lg:pl-56">
      <header className="mx-auto max-w-5xl px-4 pt-4 lg:px-10 lg:pt-8">
        <p className="text-base text-ink-soft">{site.name} · {t('today.greeting', { name: day.agent })}</p>
        <h1 className="text-3xl leading-tight font-bold">{t('today.title')}</h1>
      </header>
      <main className="mx-auto max-w-5xl px-4 lg:grid lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-10 lg:px-10">
        <section className="mt-3 lg:row-span-2" aria-labelledby="next">
          <div className="rounded-lg border-2 border-accent bg-surface p-4 lg:p-6">
            <div className="flex items-baseline justify-between">
              <h2 id="next" className="font-semibold text-accent-text">{t('today.next')}</h2>
              <span className="tnum font-medium text-ink-soft">{t('today.in', { n: day.next.inMinutes })}</span>
            </div>
            <p className="mt-1 flex items-baseline gap-3">
              <span className="tnum text-[2.5rem] leading-none font-bold">{day.next.time}</span>
              <span className="text-xl font-semibold">{day.next.buyer}</span>
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Chip tone="success">{t('visit.confirmed')}</Chip>
              <Chip>{t('lead.own')}</Chip>
            </div>
            <div className="mt-4 flex items-center gap-3 border-t border-line pt-4">
              <span className="flex gap-1">{day.next.plots.map((p) => <PlotOutline key={p} state="selected" label={p} />)}</span>
              <span className="leading-snug"><span className="block font-semibold">{day.next.area}</span><span className="tnum block text-ink-soft">{day.next.codes}</span></span>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Button variant="secondary" className="px-2"><Phone />{t('today.call')}</Button>
              <Button variant="secondary" className="px-2"><MapPin />{t('today.directions')}</Button>
              <Button size="lg" className="col-span-2">{t('today.start')}</Button>
            </div>
            <p className="mt-3 text-base text-ink-soft">{t('today.locationNote')}</p>
          </div>
        </section>
        <section className="mt-7 lg:mt-3">
          <h2 className="text-xl font-bold">{t('today.later')}</h2>
          <ul className="mt-1 divide-y divide-line">
            {day.later.map((v) => (
              <li key={v.buyer} className="flex min-h-16 items-center gap-4 py-3">
                <span className="tnum w-12 text-xl font-bold">{v.time}</span>
                <span className="min-w-0 flex-1 leading-snug">
                  <span className="block font-semibold">{v.buyer}</span>
                  <span className="block text-ink-soft">{v.area} · {t(v.plots.length === 1 ? 'today.plot' : 'today.plots', { n: v.plots.length })}</span>
                </span>
                <Chip tone={v.status === 'confirmed' ? 'success' : 'warning'}>{t(`visit.${v.status}`)}</Chip>
              </li>
            ))}
          </ul>
        </section>
        <section className="mt-6">
          <h2 className="text-xl font-bold">{t('today.followUps')}</h2>
          <ul className="mt-1 divide-y divide-line">
            {day.followUps.map((f) => (
              <li key={f.name} className="flex min-h-16 items-center gap-3 py-2">
                <span className="min-w-0 flex-1 leading-snug">
                  <span className="flex items-center gap-2 font-semibold">{f.name}{f.overdue && <Chip tone="danger">{t('today.overdue')}</Chip>}</span>
                  <span className="block text-ink-soft">{f.note}</span>
                </span>
                <Button variant="secondary" size="sm" className="w-12 px-0" aria-label={`${t('today.call')}: ${f.name}`}><Phone /></Button>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <BottomNav items={nav} brand={site.name} label={t('today.title')} active="/app" />
    </div>
  )
}
