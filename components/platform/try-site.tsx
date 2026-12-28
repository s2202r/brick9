'use client'
import { ArrowRight, BarChart3, CalendarCheck, Contact, Eye, FileText, Handshake, Inbox, IndianRupee, LandPlot, Search, Star, Users, Wrench } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { Hologram } from '@/components/art/hologram'
import { Skyline } from '@/components/art/skyline'
import { Field } from '@/components/forms/field'
import { Button } from '@/components/ui/button'
import { COLOURS, keepTry } from '@/lib/client/try-site'
import type { BusinessKind } from '@/lib/domain/trades'
import { slugFrom } from '@/lib/domain/slug'
import { fillTemplate } from '@/lib/domain/template'
import { themeCss } from '@/lib/domain/theme'
import { cn } from '@/lib/utils'

export type TryWords = Record<'kind' | 'name' | 'city' | 'colour' | 'start' | 'yours' | 'sample' | 'headline' | 'headlineWork' | 'find' | 'ask' | 'site' | 'app' | 'today' | 'leads' | 'visits' | 'deals' | 'commission' | 'reports' | 'plots' | 'projects' | 'enquiries' | 'quotes' | 'services' | 'reviews' | 'care' | 'team', string>

const Phone = ({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) => (
  <figure className={cn('w-[13.5rem] shrink-0 sm:w-60', className)}>
    <div aria-hidden className="h-[27rem] overflow-hidden rounded-[2.2rem] border-[7px] border-[#0b1418] bg-ground text-ink shadow-lift outline outline-line-strong [corner-shape:round]">{children}</div>
    <figcaption className="mt-3 text-center font-semibold">{label}</figcaption>
  </figure>
)

/** Somebody says what they do, types a name and sees their own website and app at once, before giving a number or an email. The name stays on the phone until they open the business. */
export function TrySite({ words: w, address, kinds, trades }: { words: TryWords; address: string; kinds: { key: BusinessKind; label: string }[]; trades: string[] }) {
  const [kind, setKind] = useState<BusinessKind>('dealer')
  const [name, setName] = useState('')
  const [city, setCity] = useState('')
  const [accent, setAccent] = useState<string>(COLOURS[0])
  const brand = name.trim() || w.yours
  const slug = slugFrom(name)
  const works = kind === 'service'
  // The same screens the team's app has for this kind of business.
  const menu = works ? [[Inbox, w.enquiries], [FileText, w.quotes], [Wrench, w.services], [Star, w.reviews], [Eye, w.care], [Users, w.team]] as const
    : [[Contact, w.leads], [CalendarCheck, w.visits], [Handshake, w.deals], [IndianRupee, w.commission], [LandPlot, kind === 'developer' ? w.projects : w.plots], [BarChart3, w.reports]] as const
  return (
    <div className="grid items-center gap-10 lg:grid-cols-[1fr_1.15fr] lg:gap-14">
      {/* themeCss only ever emits colours it has computed from the fixed list */}
      <style dangerouslySetInnerHTML={{ __html: themeCss(accent, '.try') }} />
      <div className="card lit space-y-5 rounded-xl p-5 sm:p-7">
        <fieldset>
          <legend className="mb-2 font-medium">{w.kind}</legend>
          <div className="grid gap-2">
            {kinds.map((k) => (
              <label key={k.key} className="press flex min-h-12 cursor-pointer items-center gap-3 rounded-md border-2 border-line bg-surface px-3.5 py-2 leading-snug font-medium has-checked:border-accent has-checked:bg-accent-soft has-checked:text-accent-text has-focus-visible:outline-2 has-focus-visible:outline-offset-2">
                <input type="radio" name="try-kind" checked={k.key === kind} onChange={() => setKind(k.key)} className="size-5 shrink-0 accent-accent" />{k.label}
              </label>
            ))}
          </div>
        </fieldset>
        <Field label={w.name} maxLength={40} autoComplete="organization" value={name} onChange={(e) => setName(e.target.value)} hint={slug ? <b className="font-semibold break-all text-ink">{address.replace('*', slug)}</b> : undefined} />
        <Field label={w.city} maxLength={30} autoComplete="address-level2" value={city} onChange={(e) => setCity(e.target.value)} />
        <fieldset>
          <legend className="mb-2 font-medium">{w.colour}</legend>
          <div className="flex flex-wrap gap-2.5">
            {COLOURS.map((c, i) => (
              <label key={c} className="grid size-12 cursor-pointer place-items-center rounded-md border-2 border-line bg-surface has-checked:border-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2">
                <input type="radio" name="try-colour" checked={c === accent} onChange={() => setAccent(c)} aria-label={`${w.colour} ${i + 1}`} className="sr-only" /><span className="size-8 rounded-sm" style={{ background: c }} />
              </label>
            ))}
          </div>
        </fieldset>
        <Button asChild block size="lg"><Link href="/signup" onClick={() => keepTry({ name: name.trim(), accent, kind })}>{w.start}<ArrowRight aria-hidden /></Link></Button>
      </div>
      <div className="try flex justify-center gap-5 max-sm:-mx-4 max-sm:justify-start max-sm:overflow-x-auto max-sm:px-4 max-sm:pb-2" role="group" aria-label={brand} tabIndex={0}>
        <Phone label={w.site}>
          <div className="flex h-11 items-center border-b border-line bg-surface px-3"><b className="wide truncate text-[0.875rem]">{brand}</b></div>
          <div className="sky skyline-veil relative isolate h-40 overflow-hidden px-3 pt-4 text-on-night"><Skyline name={brand} className="absolute inset-0 -z-20 size-full" /><p className="wide line-clamp-3 text-[1.0625rem] leading-tight font-extrabold wrap-anywhere">{works ? (city.trim() && trades[0] ? fillTemplate(w.headlineWork, { trade: trades[0], city: city.trim() }) : trades[0] ?? brand) : fillTemplate(w.headline, { city: city.trim() || null })}</p></div>
          <div className="relative z-10 mx-3 -mt-7 flex h-11 items-center justify-center gap-2 rounded-md bg-accent text-[0.875rem] font-semibold text-on-accent shadow-lift">{works ? <Wrench className="size-4" /> : <Search className="size-4" />}{works ? w.ask : w.find}</div>
          <div className="space-y-3 p-3">{works ? trades.map((x) => <div key={x} className="card flex min-h-[4.6rem] flex-col items-start justify-center gap-1.5 rounded-lg p-2.5 text-[0.875rem] leading-tight"><b>{x}</b><span className="rounded-full bg-accent-soft px-2 text-[0.75rem] font-semibold text-accent-text">{w.sample}</span></div>)
            : (kind === 'developer' ? ['project', 'villa'] as const : ['villa', 'plot'] as const).map((x) => <div key={x} className="card relative h-32 overflow-hidden rounded-lg"><Hologram type={x} code="try" frontM={9} depthM={14} className="size-full" /><span className="absolute top-2 left-2 rounded-full bg-surface px-2 text-[0.75rem] font-semibold">{w.sample}</span></div>)}</div>
        </Phone>
        <Phone label={w.app} className="sm:mt-10">
          <div className="dusk flex h-11 items-center bg-surface px-3"><b className="wide truncate text-[0.875rem]">{brand}</b></div>
          <div className="sky skyline-veil relative isolate m-3 flex h-24 items-end overflow-hidden rounded-lg p-3 text-on-night"><Skyline name={`${brand}.`} className="absolute inset-0 -z-20 size-full" /><p className="wide text-[1.0625rem] font-extrabold">{w.today}</p></div>
          <ul className="grid grid-cols-2 gap-2.5 px-3">{menu.map(([Icon, label]) => <li key={label} className="stat flex h-[4.6rem] flex-col justify-between p-2.5 text-[0.8125rem] leading-tight font-semibold"><Icon className="size-5 text-accent-text" />{label}</li>)}</ul>
        </Phone>
      </div>
    </div>
  )
}
