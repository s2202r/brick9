import { cn } from '@/lib/utils'
import apartment from './pictures/apartment.webp'
import apartmentN from './pictures/apartment-night.webp'
import build1 from './pictures/build-1.webp'
import build1N from './pictures/build-1-night.webp'
import build2 from './pictures/build-2.webp'
import build2N from './pictures/build-2-night.webp'
import build3 from './pictures/build-3.webp'
import build3N from './pictures/build-3-night.webp'
import build4 from './pictures/build-4.webp'
import build4N from './pictures/build-4-night.webp'
import farmhouse from './pictures/farmhouse.webp'
import farmhouseN from './pictures/farmhouse-night.webp'
import field from './pictures/field.webp'
import fieldN from './pictures/field-night.webp'
import house from './pictures/house.webp'
import houseN from './pictures/house-night.webp'
import office from './pictures/office.webp'
import officeN from './pictures/office-night.webp'
import deep from './pictures/plot-deep.webp'
import deepN from './pictures/plot-deep-night.webp'
import square from './pictures/plot-square.webp'
import squareN from './pictures/plot-square-night.webp'
import wide from './pictures/plot-wide.webp'
import wideN from './pictures/plot-wide-night.webp'
import project from './pictures/project.webp'
import projectN from './pictures/project-night.webp'
import room from './pictures/room.webp'
import roomN from './pictures/room-night.webp'
import shop from './pictures/shop.webp'
import shopN from './pictures/shop-night.webp'
import villa from './pictures/villa.webp'
import villaN from './pictures/villa-night.webp'
import warehouse from './pictures/warehouse.webp'
import warehouseN from './pictures/warehouse-night.webp'

/** By day and by night. */
const PICTURES = {
  apartment: [apartment, apartmentN], 'build-1': [build1, build1N], 'build-2': [build2, build2N], 'build-3': [build3, build3N], 'build-4': [build4, build4N], farmhouse: [farmhouse, farmhouseN], field: [field, fieldN], house: [house, houseN], office: [office, officeN],
  'plot-deep': [deep, deepN], 'plot-square': [square, squareN], 'plot-wide': [wide, wideN], project: [project, projectN], room: [room, roomN], shop: [shop, shopN], villa: [villa, villaN], warehouse: [warehouse, warehouseN],
} as const
export type ModelName = keyof typeof PICTURES

/**
 * A small model of land, a house or a room, photographed once by scripts/pictures, so it costs a phone no more than any picture. Lit windows where the page is dark; the browser fetches only the one that is shown.
 * It is decoration: what it shows stands beside it in words.
 */
export const Model = ({ name, night, className }: { name: ModelName; /** Always by day or always by night. */ night?: boolean; className?: string }) => (
  <>{PICTURES[name].map((p, i) => (night === undefined || night === (i === 1)) && <img key={p.src} src={p.src} width={1040} height={780} alt="" loading="lazy" decoding="async" className={cn('object-contain', night === undefined && (i ? 'night-only' : 'day-only'), className)} />)}</>
)
