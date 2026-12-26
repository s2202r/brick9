export type LandUse = 'residential' | 'agricultural' | 'horticultural' | 'commercial' | 'industrial' | 'mixed'

export type StateRule = {
  id: string
  locationId: string
  ruleType: 'buyer_limit' | 'notice' | 'stamp_duty'
  buyerScope: 'any' | 'outside_state'
  landUses: LandUse[]
  municipal: 'any' | 'inside' | 'outside'
  maxSqm: number | null
  wording: string
  effectiveFrom: string | null
  effectiveTo: string | null
  lastChecked: string | null
  isActive: boolean
}

export type RuleContext = {
  /** The plot's own state and district. Nothing else can match, so another state's rule never shows. */
  locationIds: string[]
  stateId: string
  buyerStateId: string | null
  landUse: LandUse
  insideMunicipal: boolean
  sqm: number
  today: string
}

export type RuleResult = { status: 'rules'; rules: (StateRule & { exceeds: boolean })[] } | { status: 'none_apply' } | { status: 'ask_us' }

export function applicableRules(rules: StateRule[], ctx: RuleContext): RuleResult {
  const checked = rules.filter(
    (r) =>
      r.isActive &&
      r.lastChecked !== null &&
      ctx.locationIds.includes(r.locationId) &&
      (r.effectiveFrom === null || r.effectiveFrom <= ctx.today) &&
      (r.effectiveTo === null || r.effectiveTo >= ctx.today),
  )
  if (checked.length === 0) return { status: 'ask_us' }

  const matching = checked.filter(
    (r) =>
      // An unknown home state counts as possibly outside, so the buyer still sees the notice.
      (r.buyerScope === 'any' || ctx.buyerStateId !== ctx.stateId) &&
      (r.landUses.length === 0 || r.landUses.includes(ctx.landUse)) &&
      (r.municipal === 'any' || (r.municipal === 'inside') === ctx.insideMunicipal),
  )
  if (matching.length === 0) return { status: 'none_apply' }
  return { status: 'rules', rules: matching.map((r) => ({ ...r, exceeds: r.maxSqm !== null && ctx.sqm > r.maxSqm })) }
}
