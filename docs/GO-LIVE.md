# Go-live checklist

Work from top to bottom. The app is built and tested on a computer with stand-ins for WhatsApp, Razorpay and Vercel. A test site also runs on hosted Supabase and Vercel (`docs/SETUP.md`). It has never run on a real domain or a real phone.

## 1. Must be built first

- [ ] **Real login codes.** The software is built: the admin pastes the keys in `/admin/integrations` (MSG91 or Fast2SMS for SMS, Brevo or Resend for email). The request formats come from search results, not from the companies' own pages, so press **Send a test code** first. Choose a provider and register the sender and the message text (DLT). Until SMS is ready, email login is enough, but it also needs an account and a sender address on your own domain.

## 2. Decisions only you can make

- [ ] Platform name and domain, both under `/admin/address` (the domain needs the Vercel token first). There, also switch new dealers' addresses to it. Use a domain that carries nothing else, such as email
- [ ] Price of one credit before GST, days per listing (now 30), free credits (now 3)
- [ ] Refund rule for unused credits (the policy now says each request is looked at), and a phone number or email for dealers
- [ ] The company's share of leads that come from the website, for Bisht Properties
- [ ] Domain of Bisht Properties

## 3. Checks by professionals

- [ ] **Accountant:** whether you must register for GST at all (the app also works without a GST number and then charges none). If yes: the GST rate, the SAC code and a sample bill. Ask about the signature on the bill, CGST/SGST wording for union territories, e-invoicing, credit notes and the yearly number series. I could not open the official text of Rule 46 from here
- [ ] **Lawyer:** all policies of the platform and of the dealers' sites (`content/policies/`), including who the named contact for complaints is, whether a one-year log must be kept after a deletion, and the notice in every language offered, the words "Papers checked by", who counts as responsible for false plots, data protection duties, whether a "coming soon" project may be advertised before its RERA number (the app asks for the number or a reason, and does not refuse), and the land-buying rule for each state from the law itself
- [ ] **Lawyer, property care:** the sentences on a report, who is liable for a wrong report, going onto land for an owner, keeping ownership papers, and caretakers (wages, police verification, who is liable). Try it with one or two dealers first
- [ ] **Lawyer, contractors and advisers:** the platform's part when work is bad or late, licences some trades need (electricians, architects, surveyors), the sentence about vastu, and what a developer must show about RERA
- [ ] **Lawyer, rent, quotations and reviews:** the dealer fee on a rental, whether an online yes to a quotation is enough, and when a review must be taken off
- [ ] **Native readers** for Punjabi, Marathi and Gujarati

## 4. Accounts

- [ ] Where it runs: on our own VPS with its own database (`deploy/README.md`; then the lines about Supabase's and Vercel's plans, token and limits fall away, and the nightly backup needs `BACKUP_REMOTE`, a copy off the server), or on Supabase and Vercel:
- [ ] Supabase live project in Mumbai (`brick9.vercel.app` still reads the test database), on a plan with daily backups. Restore one backup once, to know that it works
- [ ] Vercel project on a paid plan (the free Hobby plan is for non-commercial use), functions in Mumbai (`bom1`), the platform domain and its wildcard `*.platform-domain`
- [ ] Vercel token limited to that team, for connecting dealers' domains
- [ ] Razorpay account with finished KYC
- [ ] WhatsApp Business account and approved templates (`docs/WHATSAPP.md`), if you want automatic messages from day one
- [ ] The GitHub repository was public when last checked. Make it private if you do not want the code to be read

## 5. Set-up

- [ ] Send the schema and load `reference.sql` only, never `sample.sql` (`docs/SETUP.md`)
- [ ] Phone and email login on, no test numbers, SMS hook and password hook set
- [ ] Raise Supabase's limits for sending and checking login codes: all logins reach it from Vercel's few addresses, so the normal limit is shared by everybody
- [ ] A branch for production, and `git.deploymentEnabled` removed from `vercel.json`
- [ ] All variables from `docs/SETUP.md`, with new secrets that were not used for testing
- [ ] `sender_url` and `sender_secret` in Supabase Vault
- [ ] First platform admin added by hand
- [ ] In the panel: price, seller details, and the land rule of each state with its source
- [ ] A person who looks at **Payments** and **Reports** in the panel every day

## 6. Try it on the live system

- [ ] Sign up as a new dealer with a real number and go live on a real domain, by hand, start to finish
- [ ] Bisht Properties: create it by signing up, then **Make listings free**, so it uses the same path as everyone
- [ ] One full round on two real phones: booking, visit with location, deal, commission
- [ ] Notifications on Android and iPhone, and one visit with no network
- [ ] Suspend and reopen a trial business, and open its download

## 7. Razorpay, last

Keep test keys until everything above is done.

- [ ] With test keys on the live site, pay once with a success card and once with a failing one. Close the payment screen halfway once. I could not open Razorpay's documentation from here, only its official code package, so this is the first contact with the real service
- [ ] Check in Razorpay that payments are captured automatically
- [ ] Send the same webhook again from the Razorpay dashboard. The credits must not change
- [ ] Change to live keys and a new webhook secret, then set `RAZORPAY_LIVE=yes`. Live keys are refused without it
- [ ] Pay a small real amount yourself, check the bill, refund it, remove the credits in the panel and write the credit note
- [ ] If you made test payments on the live site, ask the accountant what to do with their bill numbers. Better: test on a separate project, so that the first real bill is number 1

## 8. The first two weeks

- [ ] Open with a few dealers you know
- [ ] Look at Vercel's and Supabase's error logs each day
- [ ] Ask an independent person to test the security before many dealers join
