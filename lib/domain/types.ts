export const SCENERIES = ['hills', 'plains', 'city'] as const
export type Scenery = (typeof SCENERIES)[number]

export const ROLES = ['owner', 'manager', 'agent'] as const
export type Role = (typeof ROLES)[number]

export const FACINGS = ['north', 'north_east', 'east', 'south_east', 'south', 'south_west', 'west', 'north_west'] as const
export type Facing = (typeof FACINGS)[number]
