export const SCENERIES = ['hills', 'plains', 'city'] as const
export type Scenery = (typeof SCENERIES)[number]

export const ROLES = ['owner', 'manager', 'agent'] as const
export type Role = (typeof ROLES)[number]

export const FACINGS = ['north', 'north_east', 'east', 'south_east', 'south', 'south_west', 'west', 'north_west'] as const
export type Facing = (typeof FACINGS)[number]

export const LAND_USES = ['residential', 'agricultural', 'horticultural', 'commercial', 'industrial', 'mixed'] as const

export const PROPERTY_TYPES = ['plot', 'house', 'villa', 'floor', 'apartment', 'farmhouse', 'shop', 'office', 'warehouse', 'project'] as const
export type PropertyType = (typeof PROPERTY_TYPES)[number]
export const UNIT_TYPES = PROPERTY_TYPES.filter((x) => x !== 'project')
export const PROJECT_STAGES = ['coming_soon', 'new_launch', 'under_construction', 'ready'] as const
export type ProjectStage = (typeof PROJECT_STAGES)[number]
export const FURNISHINGS = ['unfurnished', 'semi', 'full'] as const

/** Papers that must be checked, with a document, before a listing can go live. Which ones depends on what is offered, and to rent only the ownership matters; the database decides the same way. */
export const PAPER_KINDS = ['layout_approval', 'building_approval', 'title'] as const
export type PaperKind = (typeof PAPER_KINDS)[number]
export const papersFor = (type: PropertyType, rent = false): PaperKind[] => (rent ? ['title'] : type === 'plot' || type === 'project' ? ['layout_approval', 'title'] : ['building_approval', 'title'])
