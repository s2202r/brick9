import { BellRing, FileText, Star, BriefcaseBusiness, Eye, Inbox, ListChecks, ChartNoAxesColumn, ChartSpline, Clock, Download, Globe, Handshake, IndianRupee, LandPlot, LifeBuoy, Link2, MapPin, MapPinned, MessageCircle, Palette, Percent, ReceiptIndianRupee, ShieldCheck, Smartphone, Tags, Ticket, Users, Wrench, type LucideIcon } from 'lucide-react'
import type { Role } from '@/lib/domain/types'
import type { MessageKey } from '@/lib/i18n'

type Entry = { href: string; label: MessageKey; help: MessageKey; roles: Role[]; Icon: LucideIcon }
const e = (href: string, label: MessageKey, help: MessageKey, roles: Role[], Icon: LucideIcon): Entry => ({ href, label, help, roles, Icon })
const [owner, office, all]: Role[][] = [['owner'], ['owner', 'manager'], ['owner', 'manager', 'agent']]

/** Every screen a role may open, apart from those in the bar. The screens check the role again themselves. */
const GROUPS: { title: MessageKey; items: Entry[] }[] = [
  { title: 'menu.groupWork', items: [
    e('/app/visits', 'nav.visits', 'menu.visits', office!, MapPinned), e('/app/plots', 'nav.plots', 'menu.plots', ['agent'], LandPlot),
    e('/app/enquiries', 'nav.enquiries', 'menu.enquiries', office!, Inbox),
    e('/app/services', 'nav.services', 'menu.services', office!, Wrench),
    e('/app/quotes', 'nav.quotes', 'menu.quotes', office!, FileText),
    e('/app/care', 'nav.care', 'menu.care', all!, Eye),
    e('/app/deals', 'nav.deals', 'menu.deals', office!, Handshake), e('/app/commission', 'commission.title', 'menu.commissionOwner', owner!, IndianRupee), e('/app/commission', 'commission.title', 'menu.commissionAgent', ['agent'], IndianRupee),
    e('/app/reviews', 'nav.reviews', 'menu.reviews', office!, Star),
    e('/app/reports', 'nav.reports', 'menu.reports', office!, ChartSpline),
  ] },
  { title: 'menu.groupTeam', items: [
    e('/app/team', 'nav.team', 'menu.team', owner!, Users), e('/app/agents', 'nav.agents', 'menu.agents', office!, ChartNoAxesColumn),
    e('/app/settings/rates', 'nav.rates', 'menu.rates', owner!, Percent), e('/app/settings/slots', 'nav.slots', 'menu.slots', office!, Clock),
  ] },
  { title: 'menu.groupWebsite', items: [
    e('/app/settings/business', 'nav.business', 'menu.business', owner!, BriefcaseBusiness),
    e('/app/settings/public-page', 'nav.website', 'menu.website', owner!, Globe), e('/app/settings/brand', 'nav.brand', 'menu.brand', owner!, Palette), e('/app/settings/locations', 'nav.areas', 'menu.areas', owner!, MapPin),
    e('/app/settings/pages', 'nav.pages', 'menu.pages', owner!, ListChecks),
    e('/app/settings/care', 'nav.careServices', 'menu.careServices', owner!, Tags),
    e('/app/settings/domain', 'nav.domain', 'menu.domain', owner!, Link2), e('/app/settings/messages', 'nav.messages', 'menu.messages', office!, MessageCircle),
  ] },
  { title: 'menu.groupAccount', items: [
    e('/app/settings/credits', 'nav.credits', 'menu.credits', owner!, Ticket), e('/app/settings/invoices', 'nav.invoices', 'menu.invoices', owner!, ReceiptIndianRupee), e('/app/privacy-requests', 'nav.requests', 'menu.requests', owner!, ShieldCheck),
    e('/app/export', 'nav.export', 'menu.export', owner!, Download), e('/app/settings/support-access', 'nav.support', 'menu.support', owner!, LifeBuoy), e('/app/notifications', 'nav.notify', 'menu.notify', all!, BellRing), e('/app/install', 'nav.install', 'menu.install', all!, Smartphone),
  ] },
]
/** Screens about selling property. A business that sells none does not need them. */
const PROPERTY = ['/app/visits', '/app/plots', '/app/deals', '/app/commission', '/app/reports', '/app/agents', '/app/settings/rates', '/app/settings/slots']
export const menuFor = (role: Role, sells = true) => GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => i.roles.includes(role) && (sells || !PROPERTY.includes(i.href))) })).filter((g) => g.items.length > 0)
