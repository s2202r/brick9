# CLAUDE.md

Multi-tenant, white-label property sales platform for Indian plot dealers. Each tenant gets a public site and a staff PWA on their own domain.

- `docs/SPEC.md`: the source of truth
- `docs/PLAN.md`: phases, with tables, routes, screens and tests
- `docs/GAPS.md`: conflicts in the spec and the approved answers, which override the spec
- `docs/SETUP.md`: running it locally and on a test site, with sample logins
- `docs/WHATSAPP.md`: message templates and connecting a number
- `docs/GO-LIVE.md`: what must be done before real dealers use it
- `deploy/`: the shared VPS (`deploy/README.md`): the app with its own small Supabase beside it, move, backup and restore. `deploy.sh` applies new migrations there

**Status:** all five phases are built and approved by the user. It is not live: `docs/GO-LIVE.md` lists what is missing. Razorpay stays in test mode until the user says otherwise.

## Stack

- Next.js 16 (App Router, `proxy.ts`, not `middleware.ts`), React 19, TypeScript strict, Vercel
- TypeScript stays on 6.0.x: `typescript-eslint` and `eslint-config-next` do not accept 7 yet
- Supabase: Postgres, Auth, Storage, RLS. Schema changes only through CLI migrations; database types are generated
- Tailwind CSS 4, restyled shadcn/ui, Motion
- Zod, React Hook Form; TanStack Query only where client caching is needed
- Vitest (units), Playwright (flows), pgTAP (RLS)
- Razorpay, test keys only for now

Check current official docs before using an API you are unsure of.

## Commands

| Command | Does |
| --- | --- |
| `npm run db:start` | Local Supabase with sample data; writes `.env.local` |
| `npm run dev` | App on the local tenant hostnames |
| `npm run lint` / `npm run typecheck` | ESLint / `tsc --noEmit` |
| `npm test` | Vitest |
| `npm run test:db` | Resets the local database, then RLS and database function tests |
| `npm run test:e2e -- --trace off` | Resets the local database, then Playwright on the production build. Run `npm run build` first |
| `npm run check:locations` | Fails if a launch place name appears outside seed and test files |
| `npm run db:reset` | Migrations, reference seed and sample seed, local only |
| `npm run db:types` | Regenerate database types after a migration |
| `npm run translate -- ta-IN` | Drafts a new language file with Sarvam (paid, needs `SARVAM_API_KEY`). A person must read the result |
| `npm run build` | Production build |

## Architecture rules

1. **Tenant comes from the hostname.** `proxy.ts` strips incoming tenant headers, resolves the host and rewrites to an internal tenant route. Internal routes are not reachable directly. Never take a tenant from a body, query or cookie.
2. **RLS is the boundary; server filtering is the second layer.** Assume a signed-in user can call the Supabase API directly with their own token. Anything a role must not see needs its own table, because RLS hides rows, not columns.
3. **Domain logic is plain TypeScript** in `/lib/domain`: no React, Next or Supabase imports.
4. **Critical writes are single database transactions**: lead claims, slot booking, publishing with its ledger debit, webhook credits, commission creation.
5. **State changes go through the state machine** and are enforced on the server.
6. **Anonymous visitors never read base tables.** Public reads go through one `server-only` module that selects named safe columns.
7. **Every cache key and tag includes the tenant id.** Private data never enters a shared cache.
8. **Locations, units and state rules are data.** Titles are templates that read well with empty values.
9. **Units:** money in integer paise, area in square metres, time in UTC (shown in the country's time zone), phone in E.164.
10. **Membership is a row**, never a column on the user.
11. **Providers sit behind interfaces**: OTP, messages, payments, maps.
12. **All user-facing text comes from translation files.** English is the default. `messages/hi-Latn.json` lists every key.
13. Every new table ships with its RLS policy and isolation tests in the same migration change.

## Where things are

- `proxy.ts`: host to tenant, session refresh. `app/t/[site]` and `app/platform` are only reachable through it; `[site]` is the hostname
- `lib/server/access.ts`: `staffPage` for pages, `staffAction` for server actions, `platformAdmin` for the platform. Every action checks again
- `lib/server/supabase.ts`: `sessionClient` obeys RLS. `serviceClient` skips it and is only for the database functions that `login.ts`, `buyer.ts`, `buyer-actions.ts`, `public.ts`, `limits.ts`, `booking.ts`, `booking-actions.ts`, `domain-actions.ts`, `integrations.ts`, `sender.ts`, `privacy-public.ts`, `signup.ts`, `own-email.ts`, `account.ts`, `abuse.ts`, `enquiry-public.ts`, `care-public.ts`, `care-public-actions.ts`, `customer-public.ts`, `customer-public-actions.ts`, `platform-admin.ts`, `platform-address.ts`, `dealer-address.ts` and the routes in `app/api/hooks` call
- Public pages read only through `lib/server/public.ts`. It caches per tenant for 60 seconds; staff actions clear it with `revalidatePath('/', 'layout')`
- The platform's own name and addresses: the admin sets them in `/admin/address` (`platform_settings` key `name`, table `platform_domains`), read by `lib/server/platform.ts`. `PLATFORM_HOST` always keeps working and keeps `/admin` open; webhooks stay on it. New dealers' free addresses follow `dealerPattern()` in `lib/server/dealer-address.ts`: under the first address, or under the platform's own domain once the admin added a `*` DNS line; each name is then added at the hosting provider, and a problem is noted in `tenant_domains.error_code`. An older dealer moves in `/app/settings/domain` (`moveAddress`): `tenant_domains.moved_to` on the old address sends visitors on, but only while the new one works. Visitors are sent to the main address with a 307, never a 308
- `lib/server/hosting.ts` connects domains: on a server of our own (`SERVER_IP`) the dealer points an A line here and Caddy asks `app/api/hooks/certificate` before it gets a certificate; otherwise through Vercel, as follows. The admin saves the token in `/admin/integrations` (kind `hosting`); `HOSTING_TOKEN` is the older way. `HOSTING_API_URL` points tests at `tests/e2e/hosting-mock.mjs`
- Client components under `components/public` may use only the word groups in `PUBLIC_GROUPS` (`lib/i18n/index.ts`), to keep public pages light
- Words: `getT()` on the server, `useT()` in client components, `t.place(row)` for place names. Languages are listed in `lib/i18n/index.ts`; a team member's choice is `memberships.lang` and becomes the `lang` cookie at login; every new key goes into every file in `messages/`, and a unit test checks this. The OTP message is never translated
- Database errors are short codes (`last_owner`); add `error.<code>` to `messages/` to give one a sentence
- `private.*` SQL functions are helpers; `public.*` functions are the API, and each needs an explicit grant
- Forms use `ActionForm`, which keeps input when the server refuses it. `FormSheet` puts one in a bottom sheet and closes it once saved
- Messages to buyers and staff phones: the database puts a row in `message_outbox`, `lib/server/sender.ts` sends it. Only "retry" (certainly not sent) may go again by itself; a lost answer is `unsure` and waits for a person. Never add another way to send
- `tests/e2e/message-mock.mjs` stands in for WhatsApp and push services (`WHATSAPP_API_URL`, `PUSH_TEST_HOST`, both ignored when live)
- Money for credits: `payment_event`, called by `app/api/hooks/razorpay` after the signature check, adds credits paid online. The balance is the sum of `credit_ledger`; `publish_plot` and `renew_listing` spend in the same transaction. The second way in is a bank transfer (`bank_transfers`): the owner uploads proof, `answer_transfer` by the platform admin adds the credits once, with a bill when a price was set (`private.complete_payment` is shared with Razorpay). Never add another way
- A listing's paid time is a row in `listing_periods`; a job in the database ends it. Exempt tenants use the same code with a zero entry
- Platform admin: `admin_tenants()` and `support_view()` decide what the platform may see, which is counts and set-up. Never give the admin a policy on leads, contacts, `plot_private` or `plot_locations`
- Suspension: `proxy.ts` closes the public site (within 15 seconds), a trigger refuses writes, reading and `/app/export` stay
- `app/platform/(site)` is the marketing site and sign-up; `app/platform/admin` is the panel
- `tests/e2e/payment-mock.mjs` stands in for Razorpay (`RAZORPAY_API_URL`, ignored when live)
- Staff screens are listed once, in `components/away/staff-menu.ts`: the menu page and the side rail on wide screens both read it. `PageTitle wide` lets a page use the whole width
- Two apps for each dealer: the team's (`manifest.webmanifest`, starts at `/app`) and the visitors' (`site.webmanifest`, starts at `/`, also on the platform's website), offered on phones by `components/public/install-notice.tsx`, never to somebody logged in, never on a form. Tests keep that card away with `install-later` in `playwright.config.ts`
- Notifications and offline use are for the team only: `components/ui/install.tsx`, `components/away/push.tsx` (`AppCard` on the first page offers both, `/app/notifications` has a test button)
- Offline: `app/t/[site]/sw.js` keeps the page `/app/offline`, which holds nobody's data. The day itself is in `lib/client/phone-store.ts` and is wiped on logout
- Videos on a plot are `plot_videos` rows: a kind and a code, never a web address. `lib/domain/video.ts` reads pasted links and builds the player address; nothing loads from YouTube or Instagram before the visitor presses play
- Logo, tab icon and up to five home page photos: `lib/server/brand.ts`, for a dealer (`/app/settings/brand`, columns on `tenants`) and for the platform's own website (`/admin/look`, `platform_settings` key `look`). The admin does not edit a dealer's pictures
- Every header and the team's rail draw the logo, name and tagline with `BrandMark` (`components/ui/brand-mark.tsx`). `tenants.tagline` and `show_name`, or `platform_settings` key `tagline`; the name hides only when there is a logo
- On phones a dealer's site has its menu in a bottom bar (`components/public/site-bar.tsx`), so the header keeps the logo, the whole name and the language. The bar is away where a page has its own (`hasOwnBar`)
- Whoever is logged in sees "My account" and "Log out" in place of "Log in" on both public websites; the layouts ask `currentUserId()`. `proxy.ts` renews the login on every page once the login cookie is there. On a dealer's site use `LogoutButton`, which also wipes the phone's stored day
- Dealers, builders and service businesses try their own site on the platform's front page before any login: `components/platform/try-site.tsx` shows the screens of the chosen kind. The kind, name and colour stay in the tab (`lib/client/try-site.ts`) and fill the sign-up form
- Dealer list on the platform's website: `/dealers/<state>/<district>/<city>/<area>`, read by `dealerDirectory` and `searchDealers` in `lib/server/public.ts`, the only public reads about several tenants (`private.listed_tenants` decides who; samples never on the live site). Cards lead to the dealer's own site. "Verified" is `tenants.verified_checks` and `verified_on`, set only by `verify_tenant`; a new business name clears it, a new or expired RERA number clears that tick. The owner leaves the list in `/app/settings/public-page` (`in_directory`)
- Social media links of a dealer: `tenant_settings.social`, read by `lib/domain/social.ts`; `private.good_social` allows the same five services
- Places: `supabase/seeds/places/india.tsv.gz` holds every state, district, city or taluk and area, built by `build.py` there from open data. `node scripts/places-sql.mjs` turns it into SQL for `private.load_places`. No screen may load all cities or areas at once: ask for the children of one place (`lib/server/places.ts`). It is not loaded for tests
- Everything for sale is a row in `plots`: `property_type` says plot, villa, shop, project and so on, and `project_id` puts it in a project. `lib/domain/property.ts` holds which fields, papers and price kind each type has. An agent may add and prepare drafts; papers, seller and publishing stay with owner and manager
- Menu pages of a dealer's site (about, careers, projects, post property, post requirement, converters, testimonials) are listed in `lib/domain/pages.ts`. The owner switches them in `/app/settings/pages`; a page with nothing to say is closed (404) and not in the menu. Forms make `enquiries` rows, which only owner and manager read. Testimonials need the owner's word that they are real (`permitted_at`)
- Property care for every kind of property (its owner pays the dealer; the platform takes credits per job): tables `care_*`, rules in `lib/domain/care.ts` and the same list in `private.care_items`, staff actions in `lib/server/care.ts`, screens `/app/care` and `/app/settings/care`. A credit is spent once, in `assign_care_job`. The owner has no account: `/my-property/<token>` opens by a link whose hash lies in `care_links`, read only through `care_client_page`. Questions and photos follow the shape of the property (`shapeOf`: land, house, unit). A caretaker is a monthly plan with a person from `care_caretakers`, which only the office reads; the owner sees name and hours. The agent of an open job sees the place and the layout, never the person, price or ownership paper; the platform admin sees only counts. A sent report never changes and receipts are only added. `private.make_care_jobs` makes the next visit of a plan
- Not every business is a dealer: `tenants.property_role` is `dealer`, `developer` (own projects, first on the home page) or null (sells no property: no property screens or pages, `site.sells`), and `tenant_trades` holds up to 8 trades from the admin's list `trades`. `offerings` are services with prices, `works` photos of finished work (bucket `works`), `trade_periods` paid time; credits are spent once, in `publish_trade` and `renew_trade`. Rules in `lib/domain/trades.ts`, actions in `lib/server/trades.ts`, screens `/app/services` and `/app/settings/business`. Visitors see `/services`, `/works` and, on the platform's website, `/professionals/<trade or all>/<state>/<district>/<city>/<area>` through `public_professionals`
- To rent: `plots.for_rent` turns the price into a monthly rent, with `deposit_paise`, `maintenance_paise` and `min_months`. A project is never to rent. A rental needs only the title paper (`papersFor(type, rent)`, the same in `private.paper_kinds`), no RERA question. Dealer fees for rent are their own rates (`rent_*_bps`). When a tenancy ends, `end_tenancy` closes the deal and gives the property back as paused. Visitors choose with `?for=rent` or `?for=buy`
- Quotations: a row in `quotes`; the database works out every amount (`lib/domain/quotes.ts` only shows them while typing). A sent one never changes; a new price is a new row. The customer has no account: `/quote/<token>` and `/review/<token>` open by a link whose hash lies in `customer_links`, read only through `lib/server/customer-public.ts`. The yes is kept with its words and time
- Reviews are written only by customers with a deal, an accepted quotation or a care report, one per number (`private.review_source`), never from a number or login of the team. The dealer answers or asks the platform to look; only the platform admin hides one, with a reason the writer reads (`/admin/reviews`). The testimonials page stays open while there are reviews, and the average stands in the dealer lists. Testimonials typed in by the owner are something else and never count
- The 3D picture on a dealer's home page is the owner's choice (`tenants.hero_model`, `hero_plots`; `lib/domain/hero.ts`, `components/art/hero-model.tsx`). `scenery` only says whether the uploaded photos are shown
- SMS, email and WhatsApp accounts: the platform admin pastes keys in `/admin/integrations`. They lie in Supabase Vault and only `lib/server/integrations.ts` reads them; a key never goes back to a screen. Formats are in `lib/domain/providers.ts`; `PROVIDER_API_URL` points tests at `message-mock.mjs`
- Login is a code by phone or email (`loginWays()` decides which is offered). With an email key saved, `login.ts` makes the code and sends it; without one Supabase sends, only to its organization's members. A database hook refuses password logins. Somebody with a phone login adds an email to it under Menu, or on the admin's first page (`lib/server/own-email.ts`, `OwnLogin`); `memberships.email` follows `auth.users` only through `finish_own_email`
- Policies (privacy, terms, DPDP, responsibilities, code of conduct, refunds) are in `content/policies/<lang>.json` in English, Hinglish and Hindi, one set for dealers' sites and one for the platform. They must say only what the software does. Change `POLICY_DATE` in `lib/domain/policies.ts` when the meaning changes
- The first screen of both websites (`components/public/hero-frame.tsx`): a 3D town that builds itself (`components/art/town.tsx`, drawn by `town-scene.ts` with three.js, loaded after the page can be used) with the search on it. The search tells the town what is picked through `town-focus.ts`. Weak phones and data savers get `city.tsx`; never decide that by "3g", which browsers guess, and try again after a failure before giving up. Never import three.js outside `components/art/town-*.ts`, and never statically
- Land (city, mountains, peaks, valley, forest, desert) and weather (clear, hot, dry, rain, mist, snow) round the town are the owner's choice in `/app/settings/brand` (`tenants.hero_land` and so on; `head_*` is empty while the other pages follow the home page), the admin's in `/admin/look` (`save_platform_scene`). `lib/domain/scene.ts` lists them, `SceneProvider` hands them down, `Air` puts them on a part of a page as `data-land` and `data-weather`: `globals.css` takes the colours from there, `Skyline` and `town-land.ts` the shapes. The list of properties has the 3D town in its head too (`PageHead town`)
- Speed: pages must open fast on a cheap phone. The 3D town starts only after the page has loaded, on the public home pages and the list of properties, and on the team's first page only on wide screens (`Town wideOnly`); login and sign-up are drawn. Until it is ready a `Skyline` with `town-wait` stands there. English letters and the rupee sign are two small files in `app/fonts`, made by `build.py` there; no other letters load unless the page's words need them. Less important links have `prefetch={false}`. What the admin set for everybody is cached for 60 seconds (`ofPlatform` in `lib/server/public.ts`). `private.keep_awake` opens two public pages every four minutes so the server does not sleep
- Pictures of screens on the platform's website are drawn in `components/platform/shots.tsx`, with bars in place of words, so they never show made-up names or numbers
- One town runs through every page: `Skyline` (`components/art/skyline.tsx`, drawn, costs nothing) stands behind the title of every page through `PageHead` (public) and `PageTitle` (team and admin), and above the footers; `EntryScene` is the door (login, sign-up, invitation). `.dusk` is a part that is dark in both themes, words and all (rail, phone bar, footers); `.stage` is the light a drawn property stands in; `stat` is a tile with a number. New pages use these, never an `<h1>` of their own
- Pictures of property: `components/art/pictures/*.webp`, each by day and by night, are photographs of small models made by `node scripts/pictures/render.mjs [names] [--draft]` (`scenes.js` holds the models, `photo.js` the camera). `Model` (`components/art/model.tsx`) shows one; only the one for the current light is fetched. `components/art/hologram.tsx` is one property: the model of its type, and for land the shape nearest to its own with front, depth and road written on it. When a plot model changes, copy the corners the script prints into `hologram.tsx`
- `components/platform/story.tsx`: the same land from empty to lived in, moved by scrolling with CSS alone (`.story`); browsers without scroll timelines and visitors who want no movement get five cards
- `TypePicture` stands beside a form and follows the kind of property picked in it. `Tilt` (one listener per layout) turns cards with `lift` towards the mouse
- The header of both websites is `components/public/site-header.tsx`: a floating bar; `under-head` lets the first part of a page begin below it. Its menu, and the sheet on phones, show `NavTiles` (`nav-tiles.tsx`), which also says which model stands for which page (`TitleModel` puts it beside page titles)
- The look: `components/art/city.tsx` (3D city of listings) draws with CSS and SVG only. `--sky` and `--sky-low` paint the sky of the page and of the town. Light and dark come from the phone or from `ModeButton` (cookie `mode`, `data-mode` on `<html>`); `.deep` is a band that is dark in both. Colours are in `app/globals.css` and `lib/domain/theme.ts`; change both together
- Files are private and go through `lib/server/images.ts`, which drops photo location data. Every signed link for a browser goes through `fileLink` or `openFile` (`lib/server/files.ts`): on our own server storage has no public address, and `proxy.ts` hands the file out. Paths start with `<tenant>/<plot>/`
- Phone numbers reach a screen only through `reveal_phone`, or RLS on `lead_contacts`. Lists show `phone_last3`

## UI rules

- Design at 390 px first: 44 px targets, body text 16 px or more, bottom sheets, sticky primary action, safe areas
- Headings use the smaller type steps in `app/globals.css` (`--text-*`), at most 2.75rem; listings stand three in a row on wide screens
- Semantic tokens only. WCAG 2.2 AA contrast is enforced on tenant accents
- Every screen has loading, empty, error, offline and permission-denied states
- Motion is 150 to 300 ms and respects reduced motion
- Say "dealer" or "consultant" to people, never the b-word for them, and "dealer fee" for what they earn; a unit test reads every language. Old names in the database (`*_brokerage_bps`, `for_brokers`) stay
- Avoid purple gradients, glass cards, icon grids, stock handshakes, and fake testimonials, counters or urgency
- Papers wording is "Papers checked by [tenant], [date]", only for papers with a document on file; a paper the owner marked "not required" (`plot_checks.not_needed`) is shown as not checked. Never "government approved" or "guaranteed"

## Never do

- Never accept `tenant_id`, role, price or commission from the client.
- Never expose the Supabase secret key or bypass RLS for convenience.
- Never hard-code a city, area, state, land unit or state rule.
- Never show one tenant's data, brand or leads to another.
- Never publish exact location or owner details.
- Never edit or delete ledger, audit or lead event rows; add a correcting row.
- Never invent plots, reviews, approvals or statistics. Seed data is clearly marked as sample and exists only in development.
- Never start the next phase without the user's approval.
- Never use an AI model to calculate money.
- Never track an agent's location outside a visit.
