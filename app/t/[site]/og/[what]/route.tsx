import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ImageResponse } from 'next/og'
import { kindText, priceText } from '@/lib/domain/property'
import { translatorIn } from '@/lib/server/lang'
import { feet } from '@/lib/domain/search'
import { deriveAccent } from '@/lib/domain/theme'
import { livePlot, siteInfo } from '@/lib/server/public'
import { getSite } from '@/lib/server/site'

const font = (file: string) => readFile(join(process.cwd(), 'assets', file))

/** The picture shown when a link is shared on WhatsApp. In English, because the drawing library has only Latin letters. */
export async function GET(_: Request, { params }: { params: Promise<{ site: string; what: string }> }) {
  const { site: segment, what } = await params
  const site = await getSite(segment)
  const plot = /^p-\d{1,9}$/.test(what) ? await livePlot(site.tenantId, what) : null
  if (!plot && what !== 'home') return new Response(null, { status: 404 })
  const info = await siteInfo(site.tenantId)
  const { accent, onAccent } = deriveAccent(site.accent, 'light')
  const en = translatorIn('en')
  const [big, small] = plot
    ? [plot.name && /^[\x20-\x7e]+$/.test(plot.name) ? plot.name : priceText(plot, en), [plot.type !== 'plot' && plot.type !== 'project' && kindText(plot, en), plot.type === 'project' ? priceText(plot, en) : `${plot.size.toLocaleString('en-IN')} ${plot.unit.name_en}`, plot.roadM && `${feet(plot.roadM)} ft road`].filter(Boolean).join(', ')]
    : [site.name, info.cities.map((c) => c.name_en).join(', ')]
  const place = plot ? `${plot.area.name_en}, ${plot.city.name_en}` : ''
  const pegs = [[30, 60], [330, 20], [370, 320], [8, 356]]
  return new ImageResponse(
    <div style={{ display: 'flex', width: '100%', height: '100%', background: accent, color: onAccent, fontFamily: 'Anek, AnekExt', padding: 72, justifyContent: 'space-between', alignItems: 'center' }}>
      <div style={{ display: 'flex', flexDirection: 'column', width: 660 }}>
        <div style={{ fontSize: big.length > 14 ? 84 : 112, lineHeight: 1 }}>{big}</div>
        <div style={{ fontSize: 46, marginTop: 24 }}>{small}</div>
        {place && <div style={{ fontSize: 46 }}>{place}</div>}
        {plot && <div style={{ fontSize: 34, marginTop: 40 }}>{site.name}</div>}
      </div>
      <svg width="360" height="360" viewBox="-20 -8 416 394">
        <polygon points={pegs.map((p) => p.join(',')).join(' ')} fill={onAccent} fillOpacity="0.16" stroke={onAccent} strokeWidth="12" strokeLinejoin="round" />
        {pegs.map(([x, y]) => <circle key={x} cx={x} cy={y} r="18" fill={accent} stroke={onAccent} strokeWidth="11" />)}
      </svg>
    </div>,
    {
      width: 1200, height: 630,
      fonts: [{ name: 'Anek', data: await font('anek-latin-800.ttf'), weight: 800 }, { name: 'AnekExt', data: await font('anek-latin-ext-800.ttf'), weight: 800 }],
      headers: { 'Cache-Control': 'public, max-age=3600, s-maxage=300' },
    },
  )
}
