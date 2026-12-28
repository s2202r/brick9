/** The pages an owner can show or hide in the website's menu, in the order they appear. "Contact" is always there. */
export const SITE_PAGES = ['about', 'find', 'careers', 'projects', 'post-property', 'property-care', 'post-requirement', 'area-converter', 'emi-calculator', 'testimonials'] as const
export type SitePage = (typeof SITE_PAGES)[number]
export const isSitePage = (v: unknown): v is SitePage => SITE_PAGES.includes(v as SitePage)
export const pageHref = (p: SitePage) => (p === 'find' ? '/plots' : p === 'projects' ? '/plots?type=projects' : `/${p}`)

type Content = { pages: string[]; about: string; testimonials: unknown[]; jobs: unknown[]; services: unknown[] }
/** Switched on by the owner and with something on it, so no visitor lands on an empty page. */
export const pageIsOpen = (p: SitePage, info: Content, hasProjects: boolean): boolean =>
  info.pages.includes(p) && (p === 'about' ? info.about.trim() !== '' : p === 'careers' ? info.jobs.length > 0 : p === 'testimonials' ? info.testimonials.length > 0 : p === 'property-care' ? info.services.length > 0 : p === 'projects' ? hasProjects : true)

export const ENQUIRIES = ['requirement', 'property', 'job'] as const
export type EnquiryKind = (typeof ENQUIRIES)[number]
