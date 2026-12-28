import { Armchair, Bath, BedDouble, Building, CalendarClock, CalendarDays, Car, Compass, HandCoins, Layers, Ruler, Scan, SquareStack, Wallet, Waypoints, type LucideIcon } from 'lucide-react'
import { formatRupees } from '@/lib/domain/money'
import { traits } from '@/lib/domain/property'
import { feet, sqft, SQFT_IN_SQM, type PublicPlot } from '@/lib/domain/search'
import { sizeText } from '@/lib/domain/property'
import { showDate } from '@/lib/domain/time'
import type { Translate } from '@/lib/i18n'

export type Spec = [LucideIcon, string, string]

/** Every fact we hold, in the order a buyer asks. What was not entered is left out, never guessed. */
export function specsOf(p: PublicPlot, t: Translate): Spec[] {
  const is = traits(p.type)
  const n = (v: number) => v.toLocaleString('en-IN')
  const inSqft = Math.abs(p.sqm / p.size - SQFT_IN_SQM) < 0.001
  const rows: (Spec | null | false | 0 | '')[] = [
    p.bedrooms && [BedDouble, t('spec.bedrooms'), String(p.bedrooms)],
    p.bathrooms && [Bath, t('spec.bathrooms'), String(p.bathrooms)],
    [Scan, t(is.project ? 'spec.projectLand' : is.carpet ? 'spec.carpet' : is.built ? 'spec.land' : 'plot.fact.size'), sizeText(p, t) + (inSqft ? '' : ` (${t('site.sqft', { n: n(sqft(p.sqm)) })})`)],
    p.builtSqm && [SquareStack, t('spec.built'), t('site.sqft', { n: n(sqft(p.builtSqm)) })],
    p.depositPaise !== null && [Wallet, t('spec.deposit'), formatRupees(p.depositPaise)],
    p.maintenancePaise !== null && [HandCoins, t('spec.maintenance'), formatRupees(p.maintenancePaise)],
    p.minMonths && [CalendarClock, t('spec.minStay'), t('spec.months', { n: p.minMonths })],
    p.ratePaise && !p.forRent && (is.byRate || is.carpet) && [Ruler, t('spec.rate'), t('site.rate', { rate: formatRupees(p.ratePaise), unit: t.place(p.unit) })],
    p.unitCount && [Building, t('spec.units'), n(p.unitCount)],
    p.floorNo !== null && [Layers, t('spec.floor'), p.floors ? t('spec.floorOf', { n: p.floorNo, total: p.floors }) : String(p.floorNo)],
    p.floorNo === null && p.floors && [Layers, t('spec.floors'), String(p.floors)],
    p.parking && [Car, t('spec.parking'), String(p.parking)],
    p.furnishing && [Armchair, t('spec.furnishing'), t(`furnish.${p.furnishing}`)],
    p.frontM !== null && p.depthM !== null && [Ruler, t('plot.fact.dimensions'), `${feet(p.frontM)} × ${t('unit.ft', { n: feet(p.depthM) })}`],
    p.roadM && [Waypoints, t('plot.fact.road'), t('unit.ft', { n: feet(p.roadM) })],
    p.facing && [Compass, t('plot.fact.facing'), t(`facing.${p.facing}`)],
    p.launchOn && [CalendarDays, t('spec.launch'), showDate(p.launchOn, t.lang)],
    p.possessionOn && [CalendarDays, t(p.forRent ? 'spec.freeFrom' : 'spec.possession'), showDate(p.possessionOn, t.lang)],
  ]
  return rows.filter((r): r is Spec => !!r)
}

/** The few that fit on a card. */
export function shortSpecs(p: PublicPlot, t: Translate): [LucideIcon, string][] {
  const rows: ([LucideIcon, string] | null | false | 0)[] = [
    p.bedrooms && [BedDouble, String(p.bedrooms)], p.bathrooms && [Bath, String(p.bathrooms)], p.parking && [Car, String(p.parking)],
    p.unitCount && [Building, t('spec.unitCount', { n: p.unitCount.toLocaleString('en-IN') })],
    p.roadM && [Waypoints, t('plot.road', { n: feet(p.roadM) })], p.facing && [Compass, t(`facing.${p.facing}`)],
  ]
  return rows.filter((r): r is [LucideIcon, string] => !!r).slice(0, 3)
}
