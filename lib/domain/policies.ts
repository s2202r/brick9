import en from '@/content/policies/en.json'
import hinglish from '@/content/policies/hi-Latn.json'
import hi from '@/content/policies/hi.json'

/** Changes whenever a text changes in meaning. It is shown on every page and kept with each new business. */
export const POLICY_DATE = '2026-12-26'
export const POLICIES = {
  site: ['privacy', 'terms', 'data-protection', 'responsibilities', 'code-of-conduct'],
  platform: ['privacy', 'terms', 'data-protection', 'responsibilities', 'code-of-conduct', 'refunds'],
} as const
export type Whose = keyof typeof POLICIES
export type PolicyName = (typeof POLICIES)[Whose][number]
export type Policy = { intro: string; sections: string[][] }

const TEXTS: Record<string, Record<Whose, Record<string, Policy>>> = { en, 'hi-Latn': hinglish, hi }
export const isPolicy = (whose: Whose, name: string): name is PolicyName => (POLICIES[whose] as readonly string[]).includes(name)
/** Privacy and terms have had their own short addresses from the start. */
export const policyPath = (name: PolicyName) => (name === 'privacy' || name === 'terms' ? `/${name}` : `/policies/${name}`)

/** The whole text exists in three languages; everybody else gets English, and is told so. */
export function policyText(whose: Whose, name: PolicyName, lang: string, values: Record<string, string | number>): Policy & { lang: string } {
  const used = lang in TEXTS ? lang : 'en'
  const policy = TEXTS[used]![whose][name]!
  const fill = (s: string) => s.replace(/\{(\w+)\}/g, (all, key: string) => (key in values ? String(values[key]) : all))
  return { lang: used, intro: fill(policy.intro), sections: policy.sections.map((s) => s.map(fill)) }
}
