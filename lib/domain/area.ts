export type LandUnit = {
  id: string
  code: string
  nameEn: string
  nameHi: string
  sqmFactor: number
  isDefault: boolean
}

export function toSqm(size: number, unit: Pick<LandUnit, 'sqmFactor'>): number {
  return round(size * unit.sqmFactor, 4)
}

export function fromSqm(sqm: number, unit: Pick<LandUnit, 'sqmFactor'>): number {
  return sqm / unit.sqmFactor
}

export function formatArea(sqm: number, unit: Pick<LandUnit, 'sqmFactor' | 'nameEn'>): string {
  const value = fromSqm(sqm, unit)
  const digits = value >= 100 ? 0 : value >= 10 ? 1 : 2
  return `${value.toLocaleString('en-IN', { maximumFractionDigits: digits })} ${unit.nameEn}`
}

export function round(value: number, digits: number): number {
  const f = 10 ** digits
  return Math.round((value + Number.EPSILON) * f) / f
}
