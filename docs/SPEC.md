# How to use this file

1. Create an empty repo. Save this file as `docs/SPEC.md` and the prototype as `docs/prototype.html`.
2. Open Claude Code in the repo and paste **Prompt 0**.
3. Test each phase on a real phone, commit, then paste the next prompt. Do not paste two phases together.

Fill these in before you start:

| Item | Value |
| --- | --- |
| Platform name (the software, not the brokerage) | `[PLATFORM_NAME]` |
| Platform domain | `[platform-domain.in]` |
| First tenant | Bisht Properties |
| First tenant's domain | `[tenant-domain.in]` |
| Price per listing, INR, before GST | `[LISTING_PRICE]` |
| Launch city and areas (seed data, not code) | Dehradun, Uttarakhand: Kalyanpur, Bhauwala, Dhaulas, Sahaspur |

---

# Prompt 0: read and plan

```text
Read docs/SPEC.md in full and open docs/prototype.html. The prototype shows the intended flows; it is a reference for behaviour, not code to copy. Its area names are samples: all locations come from the database (section 4A).

Then:
1. Write CLAUDE.md with the stack, commands, architecture rules and the "Never do" list from the spec.
2. Write docs/PLAN.md: the phases, and for each one its tables, routes, screens and tests.
3. List every conflict or gap you find in the spec, with your recommended answer.

Do not write application code yet. Stop and wait for my approval.
```

---

# SPEC

## 1. What we are building

A multi-tenant, white-label property sales platform for Indian plot brokers. Each broker (a tenant) gets, on their own domain and under their own brand:

- a public website where buyers browse plots, shortlist up to 3 and book a visit
- a staff app (PWA) to manage plots, leads, agents, visits and commissions

The platform earns money by charging tenants per published listing. The first tenant is Bisht Properties, launching in one city. The product must work in any Indian city or state by adding data, with no code change. Its current sub-agents can later open their own tenant accounts.

**The problem to solve first:** leads are handled on phone calls and WhatsApp, nothing is tracked, and leads get stolen. Every lead needs a timestamped owner, and every visit needs proof.

## 2. Stack

- Next.js, latest stable, App Router, TypeScript strict, deployed on Vercel
- Supabase: Postgres, Auth, Storage, Row Level Security
- Tailwind CSS, shadcn/ui as a base that we restyle, Motion for animation
- Zod for validation, React Hook Form, TanStack Query only where client caching is needed
- Supabase CLI migrations in the repo, with generated database types
- Vitest for units, Playwright for flows, pgTAP or an equivalent for RLS tests
- Razorpay for tenant payments (phase 5)

Check the current official docs before using an API you are unsure of. In Next.js 16 and later the middleware file is `proxy.ts`. Keep business logic in `/lib/domain` as plain TypeScript with no React or Next imports, so a later Expo app can reuse it.

## 3. Roles

| Role | Scope | Can do |
| --- | --- | --- |
| Visitor | One tenant's website | Browse, shortlist, book, reschedule or cancel their own visit by secure link |
| Agent | Own work in one tenant | Register leads, see assigned visits, check in, see own commission |
| Manager | One tenant | Plots, leads, visits, assignments. No billing, no payouts |
| Owner | One tenant | Everything in that tenant, plus branding, domain, agents, billing |
| Platform admin | Platform | Tenants, billing, domain status, abuse reports |

One person can belong to several tenants, for example an agent for Bisht Properties and owner of their own brand. Membership is a row, never a column on the user. The active tenant always comes from the hostname, never from client input.

**Trust rule:** tenants compete with each other and with the platform's first tenant. The platform admin panel shows counts and billing, never lead names, phone numbers or exact plot locations. Support access to a tenant needs an owner-approved, time-limited grant that is written to the audit log.

## 4. Tenancy and domains

- One Vercel project and one database serve all tenants.
- `proxy.ts` reads the host, resolves it to a tenant and rewrites to an internal tenant route. Unknown hosts get a plain "site not found" page. Strip any incoming tenant header so it cannot be spoofed.
- Each tenant connects their own domain. Use the Vercel domains API to add and verify it. Show the exact DNS records returned by the API; never hard-code them. Show status as: waiting for DNS, verified, live, error with a plain-language fix.
- Support the root domain and `www`, with one redirecting to the other.
- Before the domain is live, the tenant has a preview at `[slug].[platform-domain.in]`, with `noindex` and booking switched off. The public site goes live only on the tenant's own domain.
- The platform's own domain carries the marketing page, sign-up, onboarding and platform admin only.
- Staff log in at `/app` on the tenant's domain. Session cookies are host-only, so each domain has its own login. Do not share sessions across domains.
- The manifest, icons, theme colour, page titles, Open Graph images, sitemap and robots file are generated per tenant. Nothing on a tenant's site names another tenant.
- Every cache key and tag includes the tenant id. Test that one tenant's page is never served to another.

## 4A. Locations: managed by admins, never hard-coded

No city, area or state name may appear in code, translation files, metadata, image alt text or default copy. The launch city exists only as seed data.

- **Hierarchy:** country, state, district, city, area. Each has a name in English and Hindi, a slug, a map centre, an order and an active flag. India is the only active country now; keep currency, phone format and time zone on the country so another can be added later.
- **Platform admin:** adds, edits, merges and switches off states, districts, cities and areas, one at a time or by CSV import with a preview and duplicate check.
- **Tenant owner:** picks the cities they serve, sets a default city, chooses and orders the areas shown, and can request a missing area. A requested area works at once for that tenant as "pending"; the platform admin approves it or merges it into an existing one.
- **Switching off:** hides a location from new plots and filters. Existing plots, leads and deals keep working. A location in use cannot be deleted. A merge moves plots safely and redirects old URLs.
- **Public site:** with one city, show no city picker. With two or more, show a picker, remember the choice, and use city URLs. Headlines and page titles are tenant-editable templates with `{city}`, `{area}` and `{brand}`, and must read well when a value is empty.
- **Land units:** store square metres. The admin sets which local units each state or district shows and their conversions, because a bigha differs from place to place. Gaj is the default display unit.
- **State rules:** buyer limits, notices and stamp duty notes are admin-managed records with state, optional district, wording, source link, effective dates and "last checked" date. A state with no checked rule shows "Ask us about local purchase rules", never another state's rule.
- **Teams:** managers and agents can be limited to certain cities. Assignment suggests agents who cover the plot's area. Reports filter by city and area.

## 5. Data model

Every tenant-owned table has `tenant_id`, `created_at`, `updated_at`. Money is stored as integer paise. Area is stored in square metres and shown in the local unit from `land_units` (gaj by default, 1 gaj = 0.8361 sq m). Times are stored in UTC and shown in Asia/Kolkata.

| Table | Holds |
| --- | --- |
| `tenants` | Brand name, slug, logo, accent colour, RERA number, contact, languages, status |
| `tenant_domains` | Hostname (unique), verification status, primary flag |
| `memberships` | User, tenant, role, status |
| `locations` | Country to area tree: names, slug, parent, map centre, active, approval status. Platform-owned, no `tenant_id` |
| `tenant_locations` | Cities and areas a tenant serves, order, default |
| `membership_locations` | Cities an agent or manager covers |
| `land_units` | Unit, state or district, square metre factor |
| `state_rules` | Rule type, location, limits, wording, source, effective dates, last checked |
| `plots` | Location id, size, rate, price, road width, facing, dimensions, description, approximate map point, status |
| `plot_private` | Exact location, owner's name and phone, seller agreement status. Separate table with stricter RLS |
| `plot_checks` | Layout approval, title check, land use, RERA number if any, who checked, when, document |
| `plot_media` | Photos and video, order, alt text |
| `leads` | Name, normalised phone, source, current owner, claim expiry, stage, next follow-up |
| `lead_events` | Append-only history: created, duplicate attempt, assigned, called, stage changed |
| `visits` | Lead, agent, date, slot, mode, status |
| `visit_plots` | 1 to 3 plots per visit |
| `visit_confirmations` | Hashed token, text shown to the buyer, confirmed time |
| `visit_locations` | Check-in and live points, accuracy, time |
| `deals` | Plot, lead, price, buyer and seller brokerage rates, amount received |
| `commissions` | Deal, agent, amount, status, paid time |
| `credit_ledger` | Append-only credits and debits for listings |
| `listing_periods` | Plot, start, end, ledger entry |
| `payments` | Razorpay order and payment ids, amount, GST, status |
| `consents` | What the person agreed to, wording version, time |
| `audit_log` | Append-only: who viewed or changed sensitive data |

Row Level Security is on for every table, including lookups. Anonymous visitors never read base tables; the public site uses server code that selects named safe columns. The Supabase secret key is used only in server code.

## 6. Core rules

**Lead ownership**
1. Normalise phone numbers to E.164 before saving or comparing.
2. The first valid registration in a tenant owns the lead for 60 days (tenant setting). Enforce this in one database transaction so that two agents submitting together cannot both win.
3. A duplicate attempt is refused, logged and raised as an alert to the owner. The agent sees "already registered" without the other agent's name.
4. A website booking from a number that an agent already owns goes to that agent. The owner sees why.
5. A new website lead belongs to the company. The owner assigns it.
6. If an assigned company lead has no update in 24 hours, alert the owner. Reassignment is manual.
7. Agents see full numbers only for leads they brought. For company leads they see a masked number and a call button that asks the server for the number and writes to the audit log. Tell the owner in the UI that this deters misuse but does not hide the number; true masking needs a calling provider later.

**Visits**
1. Statuses: requested, awaiting buyer, confirmed, started, checked in, completed, cancelled, no-show. Put allowed transitions in one state machine and enforce them on the server.
2. For agent-brought leads, the buyer gets a secure link showing plots, date, agent and brokerage terms, with "Confirm" and "I have already seen this plot". Website bookings confirm in the booking form.
3. The agent sees the exact plot location only after confirmation.
4. Slots have a capacity set by the tenant. Check capacity inside the booking transaction.
5. Check-in needs a location within 100 m of the plot and reported accuracy of 50 m or better. The server calculates distance. Allow an owner override with a reason. Treat location as evidence, not proof, because it can be faked.
6. Location is read only between "start visit" and "complete visit", after a plain-language permission screen. Never track an agent outside a visit. Delete location points after 180 days unless a deal or dispute is open.
7. A PWA cannot reliably read location with the screen off. Say so in the UI and save points while the app is open.

**Publishing a plot**
1. A plot can be published only if the owner has recorded the layout and title checks and uploaded a document for each. The public page says "Papers checked by [tenant], [date]", never "government approved" or "guaranteed".
2. Show purchase-limit notices from `state_rules` for the plot's own location, comparing the buyer's home state and the plot size. Seed one rule for Uttarakhand: outside buyers, residential land outside municipal limits, 250 sq m, marked "to be verified by a lawyer". Every notice advises the buyer to take legal advice.
3. Never publish the exact location, the owner's name or the owner's phone. Remove location metadata from uploaded photos.

**Commission**
1. Buyer and seller brokerage rates and the agent's share are tenant settings, copied onto the deal when it is created so later changes do not alter old deals.
2. Defaults: buyer 1%, seller 1% only if a signed agreement is recorded, agent 50% of the buyer side for leads they brought. A separate share applies to company leads; it has no default and must be set by the owner.
3. An agent's commission becomes payable only when the tenant marks the brokerage as received.
4. No commission for recruiting agents. No multi-level payouts.
5. Calculate all money in tested, pure functions. Never use an AI model for money.

**Per-listing billing**
1. Tenants buy prepaid credits through Razorpay. One credit publishes one listing for 30 days. Drafts are free.
2. Price, duration and free starter credits are platform settings. Start with 3 free credits.
3. Publishing and the ledger debit happen in one transaction. Pausing does not extend the period. Editing is free, but replacing one property with another needs a new credit: ask for confirmation when area, size and location all change.
4. Warn the tenant 5 days and 1 day before expiry. When a listing expires, it leaves the public site and all its data stays.
5. Trust only verified Razorpay webhooks, handled idempotently. Add credits once per payment, even if the webhook repeats.
6. Issue a GST invoice for each payment, with sequential numbering. Keep the tax rate in settings.
7. The first tenant has a `billing_exempt` flag. It uses the same code path with a zero-price ledger entry.

## 7. Screens

**Public site (tenant's domain)**
- Home: a full-width visual of the land, city (when more than one), area and budget search, latest plots
- Plots: filters for area, budget, size, road width; sort; list and approximate map view; shareable filtered URLs
- Plot page: photos, price, size in gaj and sq ft, road, facing, paper checks, similar plots, sticky "Add to visit"
- Visit tray: up to 3 plots, always visible once something is chosen
- Booking: date, slot, on-site or video call, name, phone, consent. No account needed
- My visit: status, reschedule, cancel, agent's name once assigned
- Privacy, terms, contact, RERA number

**Owner and manager app**
- Today: visits, overdue follow-ups, unassigned leads, alerts, money due
- Plots: list, add in a 3-step form that works on a phone with one hand, paper checks, publish
- Leads: board and list, timeline, call and WhatsApp buttons
- Visits: day view and live status of started visits
- Agents: invite by link, activity, conversion, commission
- Deals and commission
- Settings: brand, domain, cities and areas, slots, rates, team, credits and invoices

**Agent app**
- Today's visits with one clear next action
- Add lead in under 15 seconds
- My leads, my commission, profile

**Platform**
- Marketing page, sign-up and onboarding: brand, logo, colour, first plot, connect domain
- Admin: tenants, locations and area requests, land units, state rules, domain health, credits, payments, abuse reports

## 8. Design direction

It must feel like a well-made consumer product that a 45-year-old buyer in a mid-size Indian city trusts at once, on a mid-range Android phone in sunlight.

- **Subject first:** land, roads and plot boundaries are the visual language. The background scenery is a tenant setting (hills, plains, city edge or their own photo), so a site outside the hills does not look wrong. Large real photos lead. When a plot has no photo, draw a clean plot diagram with its size and road, as in the prototype.
- **Signature element:** the plot outline. Use its shape for selection, for the visit tray and for a boundary that draws itself once as a plot page opens.
- **Colour:** build semantic tokens for ground, ink, surface, accent, success and warning. Default tenant theme: stone, near-black and brick, with land greens only in imagery. A tenant chooses one accent; derive its shades and enforce WCAG AA contrast automatically.
- **Type:** one characterful sans family with Devanagari support, tabular figures for prices, body text at least 16 px.
- **Motion:** short and purposeful, 150 to 300 ms. Animate the shortlist, status changes and check-in progress. Respect reduced motion.
- **Mobile:** bottom navigation, 44 px touch targets, bottom sheets instead of modals, sticky primary action, safe-area padding.
- **States:** design loading, empty, error, offline and permission-denied states for every screen. Empty states say what to do next.
- **Avoid:** purple gradients, glass cards, generic icon grids, stock photos of handshakes, fake testimonials, fake counters, fake urgency.
- **Copy:** Hindi, Hinglish and English through translation files. Hinglish is the default. Short and plain, buttons named for what they do.

Light and dark themes for the staff app. The public site is light only.

## 9. PWA

- Per-tenant manifest and icons, install prompt after the second useful visit, and an iOS "Add to Home Screen" guide
- Offline: app shell, today's visits and assigned plots readable
- Leads added offline are queued and marked "not registered yet" until the server accepts them. Ownership starts from server time, never the phone's clock
- Web push for assignments, confirmations and expiring claims, with permission asked in context
- Never cache private data in a shared cache. Clear local data on logout

## 10. Login and messages

- Staff log in with phone OTP through Supabase Auth. Deliver OTP through a Send SMS hook behind a provider interface, so WhatsApp or an Indian SMS provider can be used. Use Supabase test numbers in development.
- Phase 1 sends buyer links with a WhatsApp "click to chat" link that opens a ready message for staff to send. Phase 4 adds the WhatsApp Cloud API with approved templates.
- Agents join only by an owner's invite, which expires in 48 hours.

## 11. Security, privacy and quality

- Rate-limit OTP, booking, lead lookup and invite endpoints. Add bot protection to public forms.
- Confirmation and visit links use random tokens, stored hashed, with expiry.
- Validate all input on the server. Check file type and size on upload. Private documents use short-lived signed URLs.
- Record consent wording and time. Provide export and deletion requests for a buyer's data. Send no analytics event containing names or phone numbers.
- Public pages: LCP under 2.5 s and CLS under 0.1 on a mid-range phone over 4G. Accessibility target is WCAG 2.2 AA.
- Structured data, clean URLs such as `/[city]/[area]/100-gaj-p-101`, and area pages with real content only.

## 12. Never do

- Never accept `tenant_id`, role, price or commission from the client.
- Never expose the Supabase secret key or bypass RLS for convenience.
- Never hard-code a city, area, state, land unit or state rule.
- Never show one tenant's data, brand or leads to another.
- Never publish exact location or owner details.
- Never edit or delete ledger, audit or lead event rows; add a correcting row.
- Never invent plots, reviews, approvals or statistics. Seed data is clearly marked as sample and exists only in development.
- Never start the next phase without my approval.

---

# Phase prompts

## Prompt 1: foundation

```text
Build Phase 1 from docs/SPEC.md: project setup, Supabase schema and migrations, RLS, hostname-based tenant resolution, phone OTP login with test numbers, memberships and invites, the location tables with admin screens to manage them (section 4A), design tokens, and the base components.

Seed two sample tenants with different brands, in two different states, so isolation and location handling can be tested on two local hostnames.

Show me the design first: build one plot page and one agent "Today" screen at 390 px and 1280 px, take screenshots, critique them against section 8, improve them once, then show me.

Done when:
- Automated tests prove tenant A cannot read or write any tenant B row, for every table and role.
- An anonymous visitor cannot reach plot_private, leads or visits.
- One user can be an agent in one tenant and an owner in another.
- A new state, city and area added from the admin panel can be used on a plot with no deploy.
- A search of the source finds no launch city, area or state name outside seed and test files.
- Lint, type check, tests and production build pass.

Then stop. Tell me what to test by hand and which environment variables to set on Vercel and Supabase.
```

## Prompt 2: leads and visits (Bisht Properties can start using it)

```text
Build Phase 2: plots with paper checks and publishing rules, lead registration with duplicate protection, buyer confirmation links, visit state machine, assignment, GPS check-in, alerts, deals and commission. Include the owner, manager and agent screens as an installable PWA. Do not build billing.

Done when:
- Two simultaneous registrations of the same phone create one owner and one logged duplicate.
- The full flow works in Playwright: lead, buyer confirm, start, check in, complete, deal, commission payable, paid.
- The exact location is absent from the network response before confirmation, not just hidden on screen.
- Check-in is refused at 150 m and accepted at 50 m.
- Commission tests cover: seller agreement missing, partial payment, owner-handled lead, company lead.

Then stop and give me a short test script that a non-technical person can follow on a phone.
```

## Prompt 3: public website and booking

```text
Build Phase 3: the public tenant website, filters, plot pages, 3-plot visit tray, booking with slot capacity, "My visit" page, per-tenant SEO, sitemap and manifest, and custom domain connection through the Vercel API.

Done when:
- A booking reaches the owner's app at once, and follows the lead ownership rules.
- A tenant with one city shows no city picker; adding a second city makes it appear, with correct titles and URLs.
- A plot in one state never shows another state's rule.
- The last seat in a slot cannot be booked twice.
- Two tenants on two hostnames show the right brand, plots, manifest and sitemap, including from cache.
- Performance and accessibility targets in section 11 are met; show me the reports.

Then stop.
```

## Prompt 4: messages and polish

```text
Build Phase 4: WhatsApp Cloud API behind the message provider interface, web push, reminders for visits and follow-ups, offline support, Hindi and English translations, owner reports, data export and deletion requests, and scheduled deletion of old location points.

Done when repeated or failed jobs never send the same message twice, and the app opens today's visits with no network. Then stop.
```

## Prompt 5: self-serve tenants and billing

```text
Build Phase 5: platform marketing page, tenant sign-up and onboarding, credits, Razorpay, GST invoices, listing expiry, tenant suspension that keeps data exportable, and the platform admin panel with the trust rule in section 3.

Done when:
- A new tenant can go from sign-up to a live site on their own domain without my help, apart from adding DNS records.
- A repeated webhook adds credits once. A failed publish never spends a credit.
- Tests prove that a platform admin cannot read lead names, phones or exact locations.

Use Razorpay test mode only. Then stop and give me a go-live checklist.
```

---

# Later: mobile app

Build it with Expo only when agents use the PWA daily. It reuses `/lib/domain`, the same Supabase project and the same API. Its main reason to exist is location during a visit with the screen off, plus more reliable notifications. Do not build it from this spec yet.
