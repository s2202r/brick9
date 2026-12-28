import { Check, FileCheck2, FileQuestion, IndianRupee, LockKeyhole, MapPin, Navigation, Star } from 'lucide-react'
import { Hologram } from '@/components/art/hologram'
import { Skyline } from '@/components/art/skyline'
import { cn } from '@/lib/utils'

/** A line of writing, drawn. These pictures show how a screen is built, so they carry no made-up names, prices or words. */
const Bar = ({ w, soft, className }: { w: string; soft?: boolean; className?: string }) => <span className={cn('block h-2 rounded-full', soft ? 'bg-line' : 'bg-ink/55', className)} style={{ width: w }} />
const Sheet = ({ className, children }: { className?: string; children: React.ReactNode }) => <div className={cn('rounded-lg border border-line bg-surface p-4 text-ink shadow-lift', className)}>{children}</div>

const Site = () => (
  <Sheet className="mx-auto w-[86%] max-w-md overflow-hidden p-0">
    <div className="flex items-center gap-1.5 border-b border-line px-3 py-2.5"><i className="size-2 rounded-full bg-line-strong/50" /><i className="size-2 rounded-full bg-line-strong/50" /><span className="ml-2 flex h-5 flex-1 items-center gap-1 rounded-full bg-sunken px-2"><LockKeyhole className="size-3 text-ink-soft" /><Bar w="38%" className="h-1.5" /></span></div>
    <div className="sky relative h-24 overflow-hidden"><Skyline name="site" className="absolute inset-0 size-full" /><div className="relative space-y-2 p-3"><Bar w="42%" className="h-2.5 bg-on-night/80" /><Bar w="28%" className="bg-on-night/40" /></div></div>
    <div className="grid grid-cols-3 gap-2 p-3">{(['villa', 'plot', 'apartment'] as const).map((x) => <div key={x} className="overflow-hidden rounded-sm border border-line"><Hologram type={x} code={x} frontM={9} depthM={13} className="h-16 w-full" /><div className="space-y-1.5 p-2"><Bar w="70%" /><Bar w="45%" soft /></div></div>)}</div>
  </Sheet>
)
const Quote = () => (
  <Sheet className="mx-auto w-[80%] max-w-sm space-y-3">
    <Bar w="46%" className="h-2.5" />
    {['58%', '44%', '64%'].map((w) => <div key={w} className="flex items-center justify-between gap-6"><Bar w={w} soft /><Bar w="16%" soft /></div>)}
    <div className="flex items-center justify-between border-t border-line pt-3"><span className="flex items-center gap-1 text-accent-text"><IndianRupee className="size-5" /><Bar w="3.5rem" className="h-2.5" /></span><span className="grid size-11 place-items-center rounded-full bg-success-soft text-success"><Check className="size-6" /></span></div>
  </Sheet>
)
const Papers = () => <Sheet className="mx-auto w-[82%] max-w-xs space-y-3">{[true, true, false].map((ok, i) => <div key={i} className="flex items-center gap-3"><span className={cn('grid size-9 shrink-0 place-items-center rounded-full', ok ? 'bg-success-soft text-success' : 'bg-warning-soft text-warning')}>{ok ? <FileCheck2 className="size-5" /> : <FileQuestion className="size-5" />}</span><span className="flex-1 space-y-1.5"><Bar w={['80%', '62%', '70%'][i]!} /><Bar w="40%" soft /></span></div>)}</Sheet>
const Lead = () => (
  <Sheet className="relative mx-auto w-[82%] max-w-xs"><span aria-hidden className="absolute top-8 bottom-8 left-[1.95rem] w-0.5 bg-line" />
    <div className="relative space-y-4">{[0, 1, 2].map((i) => <div key={i} className="flex items-center gap-3"><span className={cn('grid size-8 shrink-0 place-items-center rounded-full', i === 0 ? 'bg-accent text-on-accent' : 'border-2 border-line bg-surface text-ink-soft')}>{i === 0 ? <LockKeyhole className="size-4" /> : <i className="size-2 rounded-full bg-line-strong" />}</span><span className="flex-1 space-y-1.5"><Bar w={['72%', '54%', '64%'][i]!} soft={i > 0} /><Bar w="32%" soft /></span></div>)}</div>
  </Sheet>
)
const Visit = () => (
  <Sheet className="mx-auto w-[82%] max-w-xs overflow-hidden p-0"><div className="relative h-40 bg-[linear-gradient(var(--line)_1px,transparent_1px),linear-gradient(90deg,var(--line)_1px,transparent_1px)] bg-size-[26px_26px]">
    <svg viewBox="0 0 260 160" preserveAspectRatio="none" className="absolute inset-0 size-full" fill="none"><path d="M34 128C70 128 64 84 104 84S150 118 184 96 200 46 222 40" stroke="var(--accent)" strokeWidth="4" strokeLinecap="round" strokeDasharray="1 10" /></svg>
    <span className="absolute bottom-4 left-[7%] grid size-9 place-items-center rounded-full bg-surface text-accent-text shadow-lift"><Navigation className="size-5" /></span><MapPin className="absolute top-1 right-[9%] size-10 fill-accent text-on-accent" />
  </div></Sheet>
)
const Money = () => (
  <Sheet className="mx-auto w-[80%] max-w-sm space-y-4">
    <div className="flex items-end gap-2.5">{[34, 52, 44, 70, 62, 88].map((h, i) => <span key={h} className={cn('flex-1 rounded-sm', i === 5 ? 'bg-accent' : 'bg-accent/25')} style={{ height: h }} />)}</div>
    <div className="flex h-3 gap-0.5 overflow-hidden rounded-full"><i className="w-3/5 bg-accent" /><i className="w-1/4 bg-success" /><i className="flex-1 bg-line" /></div>
    <div className="flex gap-5"><Bar w="26%" /><Bar w="18%" soft /><Bar w="14%" soft /></div>
  </Sheet>
)
const Review = () => (
  <Sheet className="mx-auto w-[80%] max-w-sm space-y-3"><div className="flex gap-1 text-accent-text">{[0, 1, 2, 3, 4].map((i) => <Star key={i} className="size-6 fill-current" />)}</div><Bar w="92%" soft /><Bar w="70%" soft /><div className="ml-8 space-y-2 rounded-md bg-sunken p-3"><Bar w="38%" /><Bar w="80%" soft className="bg-line-strong/40" /></div></Sheet>
)
const SHOTS = { site: Site, quote: Quote, papers: Papers, lead: Lead, visit: Visit, money: Money, review: Review }
export const Shot = ({ of, className }: { of: keyof typeof SHOTS; className?: string }) => { const One = SHOTS[of]; return <div aria-hidden className={className}><One /></div> }

/** A furnished room, for those who build and design rather than sell. */
export const Room = ({ className }: { className?: string }) => (
  <svg aria-hidden viewBox="-150 -122 300 222" className={className} strokeLinejoin="round" stroke="var(--glow)" strokeWidth="1.2" style={{ '--holo-left': 'color-mix(in srgb, var(--glow) 16%, var(--model))', '--holo-right': 'color-mix(in srgb, var(--glow) 7%, var(--model))', '--holo-top': 'color-mix(in srgb, var(--glow) 30%, var(--model))' } as React.CSSProperties}>
    <path d="M0-84 112-20V34L0-30z" fill="var(--holo-right)" /><path d="M0-84-112-20V34L0-30z" fill="var(--holo-left)" /><path d="M0-30 112 34 0 98-112 34z" fill="var(--model)" />
    <path d="M30-46 78-18V10L30-18z" fill="var(--lamp)" /><path d="M54-32V-4M30-32 78-4" />
    <path d="M-88-14-52-35V-13L-88 8z" fill="var(--accent)" /><path d="M-40-41-22-51V-29L-40-19z" fill="var(--lamp)" />
    <path d="M0 6 62 41 0 76-62 41z" fill="var(--glow)" fillOpacity=".16" stroke="none" />
    <path d="M-74 14-30-11-6 3-50 28z" fill="var(--holo-top)" /><path d="M-74 14V30L-50 44V28z" fill="var(--holo-left)" /><path d="M-50 28-6 3V19L-50 44z" fill="var(--holo-right)" /><path d="M-74 14-30-11V-27L-74-2z" fill="var(--accent)" />
    <path d="M2 34 26 20 50 34 26 48z" fill="var(--holo-top)" /><path d="M2 34V42L26 56V48zM26 48 50 34V42L26 56z" fill="var(--holo-right)" />
    <path d="M86 32V-6" strokeWidth="2.4" /><path d="M74-4 80-22H92L98-4z" fill="var(--lamp)" />
  </svg>
)
