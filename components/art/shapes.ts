import type { PropertyType } from '@/lib/domain/types'

/** Boxes of one property on its 100 x 100 lot: left, top, width, depth, height. Land has none; its boundary is lit instead. */
export type Box = [number, number, number, number, number]
export const SHAPES: Record<PropertyType, Box[]> = {
  plot: [],
  house: [[18, 18, 64, 64, 34], [18, 18, 40, 64, 58]],
  villa: [[8, 30, 84, 46, 26], [44, 14, 46, 62, 48]],
  floor: [[22, 14, 56, 72, 74]],
  apartment: [[20, 20, 60, 60, 172]],
  farmhouse: [[24, 30, 56, 34, 24]],
  shop: [[6, 26, 88, 48, 32]],
  office: [[14, 24, 72, 52, 122], [28, 34, 44, 32, 146]],
  warehouse: [[2, 10, 96, 80, 38]],
  project: [[4, 4, 36, 36, 150], [58, 8, 36, 36, 196], [30, 58, 40, 36, 118]],
}
export const heightOf = (type: PropertyType) => Math.max(16, ...SHAPES[type].map((x) => x[4]))
