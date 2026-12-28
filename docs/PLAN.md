# Build plan

Assumes the recommended answers in [GAPS.md](GAPS.md); codes such as (C1) refer to it. Each phase ends with a stop for your phone test and approval.

## How a request flows

```text
browser -> proxy.ts: strip tenant headers, look up host
   platform host        -> /platform/...
   live tenant host     -> /t/[tenant]/...   public site and /app
   preview tenant host  -> same, noindex (booking on since GAPS H36)
   unknown host         -> "site not found"
```

`/platform` and `/t` are internal: requesting them directly returns 404.

```text
app/platform      marketing, sign-up, admin
app/t/[tenant]    public site, buyer links, staff app
lib/domain        phone, area, money, visit states, commission, distance (plain TypeScript)
lib/server        tenant lookup, data access, providers
messages          translation files
supabase          migrations, reference seed, sample seed, tests
```

## Phase 1: foundation

**Build order:** setup, design review with you, schema and RLS, tenant lookup, login and invites, location admin.

| Area | Contents |
| --- | --- |
| Tables, full behaviour | `tenants`, `tenant_domains`, `tenant_settings`, `tenant_rera_registrations`, `memberships`, `invites`, `platform_admins`, `platform_settings`, `locations`, `location_redirects`, `tenant_locations`, `membership_locations`, `land_units`, `state_rules`, `audit_log`, `rate_limits` |
| Tables, schema and RLS only (B3) | `plots`, `plot_locations`, `plot_private`, `plot_checks`, `plot_media`, `leads`, `lead_contacts`, `lead_events`, `visits`, `visit_plots`, `visit_slots`, `visit_confirmations`, `visit_locations` |
| Routes, tenant | `/app/login`, `/app`, `/app/invite/[token]`, `/app/team`, `/app/plots`, `/app/plots/new` (drafts only), `/app/profile`, `/app/settings/locations`, `/design/plot`, `/design/today` (design review, development only) |
| Routes, platform | `/admin/locations`, `/admin/locations/import`, `/admin/land-units`, `/admin/state-rules`, `/admin/area-requests` |
| Screens | Plot page and agent Today (designed first, at 390 and 1280 px), login, invite, team, location tree, CSV preview, merge, tenant city and area picker, not found, permission denied |
| Base components | Button, field, bottom sheet, bottom nav, status chip, plot outline, plot diagram, empty, error and offline states |

**Tests**
- Database: for each table and role, tenant A cannot select, insert, update or delete tenant B rows; anonymous reads nothing; append-only tables refuse changes; a table without coverage fails the run (B5)
- Database: one user as agent in A and owner in B, on each hostname; pending areas stay private (C9)
- Unit: phone normalising, area conversion, money, accent contrast, title templates with empty values
- Flow: test-number login, invite accepted and expired, spoofed tenant header ignored, new state to city to area to draft plot, area merge
- `check:locations`, lint, type check and build

## Phase 2: leads and visits

**Checkpoint A: plots and leads.** **Checkpoint B: visits, deals and commission (B8).** Both are built.

Added at the user's request: a new look, and a choice of language (H1 in GAPS.md).

| Area | Contents |
| --- | --- |
| New tables | `alerts`, `consents`, `deals`, `deal_terms` (rates, owner only), `deal_receipts`, `commissions`, `commission_payments`, `disputes`. Buyer links use `visit_confirmations` |
| Database functions | `register_lead`, `assign_lead`, `reveal_phone`, `publish_plot`, `create_visit`, `issue_visit_link`, `buyer_confirm`, `check_in`, `override_check_in`, `create_deal`, `record_receipt`, `pay_commission`, claim expiry and 24-hour alert jobs |
| Routes, staff | `/app/plots`, `/app/plots/[id]`, `/app/leads`, `/app/leads/new`, `/app/leads/[id]`, `/app/visits`, `/app/visits/[id]`, `/app/agents`, `/app/deals`, `/app/deals/[id]`, `/app/commission`, `/app/profile`, `/app/settings/slots`, `/app/settings/rates` |
| Routes, buyer | `/v/[token]` confirmation |
| Screens | Owner Today; 3-step plot form; paper checks; lead board, list and timeline; day view; live visit; agents; deals; agent Today; quick add lead; location permission; install guide |
| PWA | Per-tenant manifest and icons, app shell. No private data cached yet |

**Tests**
- Two simultaneous registrations give one owner and one logged duplicate
- Every allowed and refused visit transition
- Full Playwright flow: lead, confirm, start, check in, complete, deal, payable, paid
- Exact location is absent from every network response before confirmation
- Check-in: 50 m accepted, 150 m refused, accuracy worse than 50 m refused, override recorded
- Agent using their own token cannot read a company lead's phone (C1)
- Commission: no seller agreement, partial payment, owner-handled lead, company lead, missing rate, later rate change
- Photos lose location metadata; publishing without both checks and documents is refused

**Needed from you first:** OTP provider, first tenant's domain, company-lead share, legal check of paper wording.

## Phase 3: public website and booking

| Area | Contents |
| --- | --- |
| Tables | No major new ones; adds domain status fields and slot capacity use |
| Database functions | Safe public reads, `book_visit` (capacity, ownership and consent in one transaction), `reschedule_visit`, `cancel_visit` |
| Routes | `/`, `/plots`, `/[city]`, `/[city]/[area]`, `/[city]/[area]/[plot]`, `/book`, `/my-visit/[token]`, `/privacy`, `/terms`, `/contact`, `sitemap.xml`, `robots.txt`, manifest, share images; `/app/settings/brand`, `/app/settings/domain`, `/app/settings/public-page` |
| Screens | Home, list and map with filters, plot page, visit tray, booking, My visit, brand editor, domain connection |

**Tests**
- Last seat cannot be booked twice; a host of another tenant cannot take bookings
- A booking follows each ownership rule and appears in the owner's app
- One city shows no picker; a second makes it appear with correct titles and URLs
- One state's rule never appears on another state's plot; unverified rules never appear (E2)
- Two hosts, warm cache: correct brand, plots, manifest and sitemap
- Domain states against a mocked Vercel API; the live API is a manual check
- Lighthouse mobile and automated accessibility reports. These are lab results; real-phone speed is a separate check

**Built.** Lab reports are in `docs/reports/phase-3`. The live Vercel API has not been tried: it needs your token. No map budget was needed, see H2 in `docs/GAPS.md`.

## Phase 4: messages and polish

| Area | Contents |
| --- | --- |
| New tables | `message_outbox` (unique key per message), `push_subscriptions`, `privacy_requests` |
| Routes | `/app/reports`, `/app/notifications`, `/app/settings/messages`, `/app/privacy-requests`, `/privacy/request`, WhatsApp webhook, job endpoints |
| Screens | Reports by city and area, notification permission, offline and queued-lead states, language switch, privacy requests |
| Jobs | Reminders, claim-expiry notices, 180-day location deletion with deal and dispute hold |

**Tests**
- Repeated, failed and overlapping jobs never send a message twice. If the provider's answer is lost, mark it for review and do not resend
- Today's visits open with no network; logout clears local data
- Queued leads show "not registered yet" and take server time
- Every language has every key; deletion anonymises without breaking history

**Needed from you first:** WhatsApp Business account and approved templates (`docs/WHATSAPP.md`). Everything else works without them.

## Phase 5: self-serve tenants and billing

Built and approved by the user. Sign-up to live site was tested with DNS mocked; once by hand on a real domain is still to do (`docs/GO-LIVE.md`).

| Area | Contents |
| --- | --- |
| New tables | `credit_ledger`, `listing_periods`, `payments`, `invoices`, `webhook_events`, `support_grants`, `abuse_reports` |
| Routes, platform | `/`, `/pricing`, `/signup`, `/onboarding`, `/admin/tenants`, `/admin/domains`, `/admin/credits`, `/admin/payments`, `/admin/abuse`, Razorpay webhook |
| Routes, tenant | `/app/settings/credits`, `/app/settings/invoices`, `/app/settings/support-access`, `/app/export` |
| Changes | `publish_plot` gains the ledger debit (B4); live plots get a zero-price entry; expiry job and 5-day and 1-day warnings; suspension with export |

**Tests**
- Repeated or out-of-order webhook adds credits once; bad signature refused
- A failed publish spends nothing; two publishes with one credit give one success
- Invoice numbers are sequential when payments arrive together
- Platform admin cannot read lead names, phones or exact locations; a support grant expires and is logged
- Sign-up to live site, with DNS mocked, then once by hand

**Needed from you first:** listing price, GST details, Razorpay test account.

## After the phases: property care

Built, asked by the user. Tables `care_*`; screens `/property-care`, `/my-property/<link>`, `/app/care`, `/app/settings/care`; decisions in `docs/GAPS.md` H45; tests in `supabase/tests/19_care.test.sql`, `tests/unit/care.test.ts` and `tests/e2e/care.spec.ts`.

## After the phases: contractors, designers, advisers and small developers

Built, asked by the user. Tables `trades`, `tenant_trades`, `offerings`, `works`, `trade_periods`; screens `/services`, `/works`, `/professionals`, `/app/services`, `/app/settings/business`, `/admin/trades`; decisions in `docs/GAPS.md` H47; tests in `supabase/tests/20_trades.test.sql`, `tests/unit/trades.test.ts` and `tests/e2e/trades.spec.ts`.

## After the phases: rent, quotations and reviews

Built, asked by the user. New columns on `plots` and `deals`; tables `quotes`, `customer_links`, `reviews`; screens `/app/quotes`, `/app/reviews`, `/quote/<link>`, `/review/<link>`, `/admin/reviews`; decisions in `docs/GAPS.md` H48 to H50; tests in `supabase/tests/21_rent_quotes_reviews.test.sql`, `tests/unit/quotes.test.ts` and `tests/e2e/rent-quotes-reviews.spec.ts`.

## Database tests

They run on the real local Supabase stack (`npm run test:db`), not on a stand-in.
