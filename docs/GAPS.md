# Conflicts and gaps in the spec

Every item has a recommended answer. **Status: approved on 26 December 2026.** Items marked **Decide** still need facts or choices from you, by the phase shown.

## A. Missing inputs

| # | Missing | Recommended answer | Needed by |
| --- | --- | --- | --- |
| A1 | `docs/prototype.html` was not supplied, but the spec uses it for flows and the plot diagram. **Decide** | Send it. Otherwise I design flows from the spec text, and you judge them at the Phase 1 design review | Phase 1 |
| A2 | Platform name and domain. **Decide** | Keep both in configuration, so Phase 1 can start with placeholders | Phase 2 |
| A3 | First tenant's domain. **Decide** | Connect the real domain before the Phase 2 pilot. Logins and installed PWAs are tied to a hostname, so a later change makes every agent reinstall | Phase 2 |
| A4 | Listing price, the platform's GST registration and invoice details. **Decide** | Platform settings, no code default | Phase 5 |
| A5 | Company-lead commission share. **Decide** | The owner must set it. See D2 | Phase 2 |

## B. Conflicts between phases

| # | Conflict | Recommended answer |
| --- | --- | --- |
| B1 | Real agents log in during Phase 2, but only test numbers are planned and WhatsApp arrives in Phase 4 | **Decide.** Pick a real OTP provider for Phase 2. In India, SMS needs DLT registration of sender and templates, which takes time, so start it during Phase 1 |
| B2 | Staff log in at `/app` on the tenant's domain in Phase 2, but domain connection is built in Phase 3 | Add the first tenant's domain by hand in Vercel for Phase 2. Phase 3 automates it |
| B3 | Phase 1 must show a new area "used on a plot" and must test leads and visits, yet plots, leads and visits are Phase 2 | Phase 1 creates those tables with RLS and a minimal draft-plot form. Phase 2 adds the behaviour |
| B4 | Publishing must debit the ledger, but billing is Phase 5 | Phase 2 publishes through one database function with no ledger. Phase 5 adds the debit inside that function, and a migration gives already-live plots a zero-price entry |
| B5 | Phase 1 tests "every table", but later tables do not exist yet | The isolation test reads the table list from the database catalogue and fails for any table without coverage. It grows by itself |
| B6 | Hinglish is the default language, but translations are Phase 4 | Use translation files with Hinglish from Phase 1. Phase 4 adds Hindi and English |
| B7 | Expiry and 24-hour alerts in Phase 2 need a scheduler | Use database cron from Phase 2, with alerts inside the app. Push and WhatsApp follow in Phase 4 |
| B8 | Phase 2 is far larger than the others | Keep one phase, with a check-in to you halfway: plots and leads first, then visits and money |

## C. Security and privacy

| # | Gap | Recommended answer |
| --- | --- | --- |
| C1 | RLS hides rows, not columns. An agent who can read a company lead row can fetch the full phone number with their own token, whatever the screen masks | Move phone numbers to a separate `lead_contacts` table. Agents read it only for leads they brought; a logged server call returns it for company leads |
| C2 | `plot_private` mixes exact location, which agents get after confirmation, with the seller's phone, which they should not | Split into `plot_locations` and `plot_private` |
| C3 | A buyer link sent from the agent's own phone can be opened and confirmed by the agent | Store when it was opened and a device fingerprint hash, and flag to the owner any confirmation from the agent's own device or session. Let the owner send the link instead. From Phase 4 the system sends it directly. Until then it is evidence, not proof |
| C4 | An agent could register a whole phone book and hold every number for 60 days | Require an area or plot of interest, limit registrations per agent per day (tenant setting), and alert the owner to spikes |
| C5 | "Already registered" lets an agent test which numbers the dealer holds | Accept, because the message is useful, but rate-limit and log it |
| C6 | "Anonymous never reads base tables" and "never bypass RLS for convenience" leave open how the public site reads | Narrow database functions that return safe columns, callable only by the server, used from one module |
| C7 | A user in two tenants passes RLS for both | RLS proves membership; every server query also filters by the hostname's tenant. Tests cover the two-membership user on each host |
| C8 | "Platform admin cannot read leads" cannot bind whoever holds the Supabase project login | Enforce it in the app and RLS. State the limit honestly to tenants, and restrict and log project access. Do not promise more |
| C9 | Pending area names requested by one tenant would show in the shared `locations` table | Add `requested_by_tenant_id`; pending rows are visible to that tenant and the platform admin only |
| C10 | Append-only history conflicts with deleting a buyer's data | Never write names or phones into events or audit rows. Deletion anonymises the lead and its contact row. Invoices are kept as tax law requires |
| C11 | A random offset recalculated on each load can be averaged back to the exact point | Store one approximate point, generated once, and never derive it in the response |
| C12 | One Supabase project sends one style of OTP, so tenant A's agent may see another brand | Word the OTP with the platform's name only |
| C13 | The spec does not name the data protection law. The DPDP consent and notice rules are reported to apply from 13 May 2027 | Build consent, notice, export and deletion now. Treat the tenant as responsible for its buyers' data and the platform as its processor. Lawyer to confirm |
| C14 | Bot protection must work on any number of tenant domains | Prefer a provider that needs no per-domain registration. Confirm the choice at Phase 3 |

## D. Business rules that are unclear

| # | Gap | Recommended answer |
| --- | --- | --- |
| D1 | Tests need "partial payment", but the rule only says payable when received. **Decide** | Agent's commission becomes payable in proportion to buyer dealer fee received, rounded down, with the remainder on the last payment. Example: dealer fee Rs 1,00,000 and share 50%; Rs 40,000 received makes Rs 20,000 payable. Needs a `deal_receipts` table that separates buyer and seller money |
| D2 | What if a company-lead deal closes with no share set? | Save the deal and show commission as "rate needed". Never assume zero |
| D3 | The agent who owns the lead and the one who did the visit may differ | Commission goes to the lead's owner at deal creation. The owner may name another agent, with a reason. No splitting in this version. An owner-handled lead pays none |
| D4 | What happens after 60 days? **Decide** | The claim lapses and the lead becomes the company's, so anyone may bring it again. An open visit or deal pauses the lapse. Only the owner can extend it |
| D5 | Managers have "no payouts", but do they see deals? | Managers create deals and see price and status. Rates, commission amounts, "received" and "paid" are owner only |
| D6 | "I have already seen this plot" has no resulting status | Record it per plot, keep the visit at "awaiting buyer" and alert the owner, who continues or cancels |
| D7 | A visit has up to 3 plots but one check-in | Check in at each plot. "Checked in" means at least one; completion lists any missed plot |
| D8 | Video visits cannot pass a location check | Separate path: confirmed, started, completed, with no location read |
| D9 | "Requested" is unclear for website bookings, which confirm in the form | Website booking goes straight to "confirmed", with no agent yet. "Requested" is a staff-created visit before the link is made |
| D10 | Rescheduling after confirmation | A change of date or plots by staff returns the visit to "awaiting buyer". A change by the buyer stays confirmed |
| D11 | 100 m rule and reported accuracy | Measure to the reported point, ignore the accuracy radius, and separately require accuracy of 50 m or better |
| D12 | Location points are kept while a dispute is open, but nothing records a dispute | Add a `disputes` table. "Open deal" means commission is not fully paid |
| D13 | Two buyers for one plot | Allow one active deal per plot, enforced in the database |
| D14 | Tax deducted on commission, and GST on dealer fee | Out of scope. Show gross amounts, labelled as such; the tenant's accountant handles tax |
| D15 | The same buyer using a second phone number | Owner can link two leads with a reason. No automatic matching |

## E. Property law and compliance

| # | Gap | Recommended answer |
| --- | --- | --- |
| E1 | The seeded 250 sq m rule looks incomplete. Press reports on the state's 2025 land law describe an agricultural and horticultural purchase ban for outsiders in 11 of 13 districts, and an affidavit for the 250 sq m residential purchase. **Decide who verifies** | Have a local property lawyer confirm wording, districts and dates. Rules get land use, inside or outside municipal limits, and district as conditions |
| E2 | Spec seeds an unverified rule, but also says unchecked rules must not show | An unverified rule never shows publicly. Buyers see "Ask us about local purchase rules" until a check date is recorded |
| E3 | The notice compares the buyer's home state, which is never asked for | Ask on the plot page's notice and in booking, optional. If unanswered, show the notice |
| E4 | Notices need facts plots do not hold | Add land use and "inside municipal limits" to `plots`, both required to publish |
| E5 | RERA registration is per state, but the tenant has one number | Add `tenant_rera_registrations` by state, with expiry. Show the one matching the plot's state |
| E6 | Layouts above the RERA threshold (500 sq m in the central Act; states can set lower) may not be advertised without a project number | To publish, require a project RERA number or a recorded reason it is not needed. Lawyer to confirm |
| E7 | Maps shown in India must depict its borders as officially recognised | Make this a condition when choosing the map provider in Phase 3 |

## F. Data and URLs

| # | Gap | Recommended answer |
| --- | --- | --- |
| F1 | City URLs are for two or more cities, yet section 11 puts the city in every plot URL | Always include the city. Adding a second city then changes no URL |
| F2 | City slugs can clash with `/app` or `/plots`, or with a same-named city in another state | Reserve route names, and add the state to a slug only when it clashes |
| F3 | Size appears in the plot URL and can change | Match on the plot code only, and redirect to the current address |
| F4 | "Launch city is only seed data" and "seed data only in development" conflict | Two seeds: reference data (locations, units, rules) for production, sample data for development only |
| F5 | Converting gaj to square metres loses precision | Store square metres as an exact decimal, plus the size and unit as typed |
| F6 | The default unit (gaj) must not be hard-coded | Store the default display unit on the country, with state and district overrides |
| F7 | Tables the spec implies but does not list | `invites`, `tenant_settings`, `visit_slots`, `lead_contacts`, `plot_locations`, `alerts`, `buyer_links`, `deal_receipts`, `disputes`, `tenant_rera_registrations`, `location_redirects`, `platform_admins`, `support_grants`, `push_subscriptions`, `message_outbox`, `privacy_requests`, `webhook_events`, `invoices`, `platform_settings`, `abuse_reports`, `rate_limits` |

## G. Hosting and tools

| # | Gap | Recommended answer |
| --- | --- | --- |
| G1 | Preview addresses on `*.[platform-domain]` need a wildcard certificate, which on Vercel normally means moving that domain to Vercel's nameservers | Use a platform domain that carries nothing else that would be disrupted, such as email |
| G2 | TypeScript 7 is the latest release, but the current lint tools do not accept it | Pin TypeScript 6.0.x |
| G3 | Region is not stated | Database and server functions in Mumbai |
| G4 | "Test on a real phone" needs HTTPS for location and PWA | Test on a Vercel preview with a separate staging Supabase project |
| G5 | Map provider is not in the stack | Choose at Phase 3 behind an interface, with a budget from you |

## H. Changes the user asked for later

| # | Change | How it is built |
| --- | --- | --- |
| H1 | Let people choose their language. The spec planned Hinglish first and more in Phase 4 | Hinglish (default), English, Hindi, Punjabi, Marathi and Gujarati, chosen on the login page, the menu and the buyer page, and remembered on that phone. Punjabi, Marathi and Gujarati are computer translated and need a native reader. The buyer's confirmation stores the exact words shown |
| H2 | Map provider (E7, G5) | Pictures from OpenStreetMap behind the approximate spots (asked by the user after Phase 5). It costs nothing, but its free service is meant for light use and does not promise to stay up; with many visitors take a paid map service. How it draws India's borders was not checked by a lawyer |
| H3 | Phone numbers in website bookings are not checked with a code | A code for every booking needs the SMS provider and loses visitors. Instead: two open visits per number, limits per device and address, a hidden check that stops simple scripts, and the owner's team calls to confirm |
| H4 | A removed domain whose DNS still points here | Its owner should delete the DNS lines too, or another account could connect that name later |
| H5 | Search titles and share pictures | Titles use the tenant's template and the reader's language. Share pictures are in English, because the drawing library has only Latin letters |
| H6 | Never sending twice, when WhatsApp cannot promise it | WhatsApp has no way to say "this is the same message again". So a message is tried again by itself only when it certainly never left. If the answer is lost it is marked "Pata nahi", and a person decides |
| H7 | Which messages buyers get | Four, all about a visit. No marketing. Reminders go the evening before and two hours before, not at night, and the owner can switch them off |
| H8 | WhatsApp in Punjabi, Marathi and Gujarati | Buyers with those languages get the Hindi message until such templates are approved |
| H9 | Working without a network | Today's and tomorrow's visits, live plots and new leads. A visit cannot be started or finished offline, because times and places must come from the server. The saved day, with buyers' numbers for those visits, stays on that phone until logout |
| H10 | What "delete my details" means | Name, number, note and links go. Visits, deals and commission stay without a name, so the accounts still add up. It is refused while money or a dispute is open. The owner must call the number first, because the form has no code check |
| H11 | A buyer's WhatsApp replies | Not stored. The team is told to call. STOP and START are obeyed |

| H12 | Is the listing price with or without GST? | Without. GST is added on top and shown before paying |
| H13 | Do free tenants' listings also end after 30 days? | Yes, so that no old plot stays online by accident. Renewing costs them nothing |
| H14 | When a listing can be extended | In its last 7 days. The new days are added to the old ones |
| H15 | Stopping people from collecting free credits | Free credits once per phone number, and at most 3 businesses per number |
| H16 | What support sees when an owner allows it | Set-up only: plot codes, what is missing, counts, message errors. Never a name, phone number or exact place, not even then. Only the owner can start it, for 1, 24 or 72 hours, and every look is in the owner's log |
| H17 | One login for all addresses? | No. A login belongs to one web address, so after sign-up the owner gets one more code on the new address |
| H18 | What a suspended business can still do | See everything, download everything, and delete a buyer's details on request. Nothing else changes, and time that was paid for keeps running |
| H19 | Refunds | By hand: refund in Razorpay, remove the credits and issue a credit note. The panel lists every refund that waits for this |
| H20 | Who reads reports from visitors | Only the platform. The dealer is not told who reported. A reporter's contact is deleted after 90 days |
| H21 | Dealers want Instagram Reels, YouTube Shorts and YouTube videos on a listing (asked by the user after Phase 5) | Owner and manager paste a public link, up to 6 for each plot, optional for publishing. Only the video's code is kept. The player loads after the visitor presses play. A reminder asks the dealer to check that the exact place, owner and phone number are not shown; the software cannot check this |
| H22 | "Admin" uploading logo, favicon and hero slider (asked by the user after Phase 5) can mean a dealer's owner or the platform admin | Both, each for their own website. A tab icon, and up to five home page photos that change by themselves, with a pause button and no movement for people who ask for less motion |
| H23 | Agents may add properties, projects, coming soon and new launch (asked by the user after Phase 5) | An agent makes and prepares drafts. Only owner and manager see the seller, check papers and publish. A draft's papers must be checked again if its area, size, unit or type changes |
| H24 | What a project is | A listing of its own, with a stage (coming soon, new launch, under construction, ready). Properties inside it are normal listings. Each one costs one credit, the project page too |
| H25 | Price of a villa, flat or shop | The full price, because a rate per gaj misleads for buildings. A plot keeps rate and total. "Ask for the price" is allowed |
| H26 | Papers for different kinds | A building needs its approved plan or completion certificate where a plot needs the layout approval. Title papers are needed for all |
| H27 | Login before SMS works | By a code to an email address, for staff, sign-up and admin. A person has one login for each phone or address, so whoever changes later is invited again |
| H28 | Where the keys for SMS, WhatsApp and email are kept | Pasted by the platform admin, encrypted in the database vault, never shown again. The admin can switch each one off |
| H29 | A look unlike other property websites, in light and dark | A 3D city made of the dealer's own listings, and a drawing for a listing without photos, always marked as a drawing. The phone's setting decides between light and dark until the visitor taps the button |
| H31 | Publishing without a layout approval or title paper (asked by the user after Phase 5; the spec wanted both) | The owner may mark a paper "not required". It is written in the audit log, and the public page says that this dealer did not check it. Land use, municipal limits and RERA stay needed |
| H32 | Credits before Razorpay is live (asked by the user) | Bank transfer: the owner uploads proof, the platform admin checks the bank account and approves. Credits are added once; a GST bill is made when price and GST details are saved |
| H33 | Menu pages and language (asked by the user) | Nine pages the owner can switch off; empty ones stay hidden. Each team member's language is kept with their membership |
| H34 | English first (asked by the user; the spec said Hinglish) | English for visitors, team and messages until somebody picks another language |
| H35 | All states, districts, cities and areas of India (asked by the user) | From open data: the India Post directory (data.gov.in) and GeoNames (CC BY 4.0). "City" is the town or taluk an area belongs to. Names are English only. New or missing areas can still be asked for |
| H36 | Booking on the free address (asked by the user; the spec switched it off before the own domain) | Open there too. Search engines are still kept away until the dealer has an own domain |
| H37 | Found when the spec was compared with the software again | Added: the leads board next to the list, team members who cover the buyer's city first when a lead is given out (a suggestion only), and visit times as a set-up step |
| H38 | The platform has no GST number (asked by the user) | Price and payment details can be saved without one. Then no GST is charged, and the bill is a plain bill that says so. Bills keep one number series, also after registering later: ask the accountant |
| H39 | Platform name and domain set by its admin (asked by the user) | Name and web address screen in the admin panel. The first address always works and keeps the admin panel. Dealers' addresses do not move. New free ones stay under the first address until the admin chooses the platform's own domain, which needs one DNS line for all names. An older dealer's owner may move there; the old address sends visitors on |
| H40 | Dealer list on the platform's website (asked by the user; the spec keeps every dealer apart) | `/dealers`, by state, district, city and area. It shows only what each dealer's own website shows, and leads there. On for everyone; the owner can switch it off. Suspended and sample dealers and empty sign-ups are not in it. A dealer's own website still shows nobody else. "Verified" is said only after the platform admin ticked what was seen, with the date; it is about the dealer, never about a property |
| H41 | App for visitors (asked by the user; before, only the team was offered one) | On a phone, a visitor of a dealer's site or of the platform's site is offered to install it. It opens the website, not the team's side, sends no notifications, and once closed the offer stays away for 14 days |
| H42 | First screen (asked by the user: a wow first, then search) | A 3D town fills the first screen of both websites, with the search on it. The platform's own site now opens with the search for property and dealers; what it offers dealers comes right below |
| H43 | Landscape and weather (asked by the user) | The owner picks one of six lands and one of six weathers for the home page, and if wanted another pair for the head of the property list and the other pages. It is a drawing of a mood, not a picture of the real place. The weather is not the real one either |
| H44 | The word for the platform's customers (asked by the user) | "Dealer" or "consultant" everywhere, "dealer fee" for their earnings, in all languages and policies. The spec and old database names keep the earlier word |
| H45 | Property care for land owners (asked by the user, plan approved; the spec has none) | A dealer offers one-time checks, regular visits and other work at their own price. The land owner pays the dealer directly; the platform takes credits per job (1 each until the admin changes it under Credits), once, when the job is given to a person. Before that: a paper that shows the owner, and the owner's yes, on their page or signed. A report says what was seen that day, with the phone's place read once on arrival, and never speaks of title or a guarantee. Left out: video, automatic refund of a credit, payment through the platform. The terms need a lawyer |
| H46 | Property care for flats, shops, houses, warehouses, and caretakers (asked by the user) | Same rules as H45. The questions and needed photos depend on the kind: a flat has no boundary to look at, a building needs front and door. A caretaker is offered per month; the monthly report on the property costs care credits like any regular visit, the caretaker's own days cost none. The platform does not check caretakers; the dealer notes the day the identity card was seen, never its number |
| H47 | Contractors, interior designers, vastu consultants and others, and small developers (asked by the user; the spec knows only property dealers) | A business says what it does: dealer, developer (sells its own projects), or no property, plus up to 8 trades. Trades are a list the platform admin keeps. One trade costs credits (1 unless the admin changes it) and stays on the website and in the list by area as many days as a listing. The customer pays the business directly. Photos of work need the owner's word that it is their own. The platform does not check the quality of work and says so. No result of vastu or other advice may be promised |
| H48 | Property to rent (asked by the user; the spec knows only sale) | Any kind except a whole project can be to rent: monthly rent, deposit, maintenance, free from, shortest stay. Needed before publishing: the title paper, or the mark "not required". RERA and land purchase rules are not asked. Same credits as a sale listing. The dealer fee has its own rates for tenant and owner, worked out on one month's rent. When the tenant leaves, one press gives the property back as paused. Rent collection and agreements are not part of it |
| H49 | Quotation (asked by the user) | Owner or manager writes lines, GST, payments in parts and conditions; the database works out the amounts. The customer opens a private link and says yes or no online; words and time are kept. A sent quotation never changes. It costs no credits. The yes is an agreement between customer and business; the platform is no part of it and takes no payment. Whether an online yes is enough for large jobs is a question for the lawyer |
| H50 | Reviews and stars (asked by the user) | Only a person with a deal, an accepted quotation or a care report can write, one per number, through their private link, and can change or remove it at any time. The business can answer and can ask the platform to look, but cannot hide it or close the page. The platform admin hides one only with a reason, which the writer sees. The average stands on the dealer's site and in both lists |
| H51 | Tagline and hidden name (asked by the user) | The owner may write a line of up to 60 characters under the logo and name, and may hide the name beside the logo. Without a logo the name always shows. The business name itself stays required, because bills, policies, messages and the lists need it. The platform's own website has the same two choices |
| H30 | Policies: privacy, terms, DPDP, responsibilities, code of conduct, refunds (asked by the user after Phase 5) | Written from what the software does, for dealers' sites and for the platform. Full text in English, Hinglish and Hindi; other languages get the short version and the English text. Not checked by a lawyer |

## Sources behind these notes

- [Vercel: configuring domains for multi-tenant platforms](https://vercel.com/docs/platforms/multi-tenant-platforms/configuring-domains)
- [Supabase: Send SMS hook](https://supabase.com/docs/guides/auth/auth-hooks/send-sms-hook)
- [Next.js: proxy file convention](https://nextjs.org/docs/app/api-reference/file-conventions/proxy.md)
- Land law, press reports only, enacted text not read: [ThePrint](https://theprint.in/india/uttarakhand-bans-outsiders-from-buying-agricultural-horticultural-land-in-states-11-districts/2503148), [Scroll](https://scroll.in/latest/1079495/uttarakhand-assembly-clears-bill-to-restrict-outsiders-from-buying-agricultural-land)
- RERA: [PIB document](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2021/nov/doc202111121.pdf)
- DPDP duties (72 hours after a leak, answers within 90 days at most), from summaries, not the official text: [PIB](https://pib.gov.in/PressReleasePage.aspx?PRID=2190655), [SCC Online](https://www.scconline.com/blog/post/2025/12/26/digital-personal-data-protection-rules-2025-key-highlights/)
- DPDP dates: [Bar and Bench](https://www.barandbench.com/law-firms/view-point/meity-notifies-final-digital-personal-data-protection-rules-2025), [Taxmann](https://www.taxmann.com/post/blog/analysis-indias-dpdp-act-and-rules/)

DLT, map-border and tax notes come from general knowledge and were not checked against a source here.
