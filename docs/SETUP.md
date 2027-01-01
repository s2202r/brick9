# Setup

## On your computer

Needs Node 22 and Docker.

```bash
npm install
```

```bash
npm run db:start
```

This starts Supabase, loads the sample data and writes `.env.local`.

```bash
npm run dev
```

| Address | What it is |
| --- | --- |
| http://namuna.localhost:3000 | Sample tenant A's website. Add `/app/login` for the team app |
| http://udaharan.localhost:3000 | Sample tenant B, in another state |
| http://localhost:3000/admin/login | Platform admin |
| http://namuna.localhost:3000/design/plot and `/design/today` | Design review screens |

The code for every sample login is `123456`.

| Number | Who |
| --- | --- |
| 9000000001 | Platform admin |
| 9000000011 / 12 / 13 | Tenant A owner / manager / agent |
| 9000000021 | Agent in A and owner of B |
| 9000000031, 9000000032, 9000000081, 9000000082 | Not in any team; use them to test invites and sign-up |

`npm run db:reset`, `npm run test:db` and `npm run test:e2e` wipe the local database and reload the sample data.

## Test site for a real phone

One exists already: Supabase project `brick9-test` (Mumbai) and Vercel project `brick9`, as a preview deployment. Its addresses are `brick9-platform`, `brick9-namuna`, `brick9-udaharan` and `brick9-naya`, each followed by `.vercel.app`. The last one is for trying sign-up: choose `naya` as the web address. The login code is not `123456` there and is not written down here, because this repository is public; it is in Supabase under Authentication, Phone.

To update it: run any new migration on `brick9-test` first, deploy the commit as a preview, then point the four addresses at the new deployment.

`brick9.vercel.app` is the same code as a production deployment. For now it reads the same `brick9-test` database, because the free Supabase plan allows two projects and both were taken. No sample dealer has an address there. Before real use it needs its own database with new secrets (`docs/GO-LIVE.md`).

Pushing does not deploy (`git.deploymentEnabled` in `vercel.json`), because Vercel treats the repository's default branch as production. The steps below are for making another one.

Use a separate Supabase project for testing, never the one real tenants will use.

(For our own server, where database and app run side by side, see `deploy/README.md` instead.)

**1. Supabase project** (Mumbai region)

1. Link it and send the schema:

   ```bash
   npx supabase link --project-ref YOUR_TEST_PROJECT
   ```

   ```bash
   npx supabase db push
   ```

2. Load reference data, then sample data. The second command refuses to run without the option, so it cannot reach a live project by accident:

   ```bash
   psql "$TEST_DB_URL" -f supabase/seeds/reference.sql
   ```

   ```bash
   PGOPTIONS="-c app.allow_sample_data=yes" psql "$TEST_DB_URL" -f supabase/seeds/sample.sql
   ```

   A listing of every kind and two projects, for looking at the design (safe to run again):

   ```bash
   psql "$TEST_DB_URL" -f supabase/seeds/showcase.sql
   ```

3. In Authentication, turn on Phone and Email login, set both email templates (confirm signup, magic link) to `supabase/templates/code.html`, and add the numbers above as test numbers with the code `123456`. Set an end date on them.
4. In Authentication, Hooks, add a Send SMS hook of type HTTPS: `https://YOUR_PLATFORM_HOST/api/hooks/send-sms`. Copy its secret. Test numbers do not use the hook.
5. Leave the Send Email hook off. Once an email company is saved in `/admin/integrations`, the app sends the codes itself. Until then Supabase sends them, a few an hour and only to members of the Supabase organization.
6. Add a Customize Access Token hook of type Postgres: `public.refuse_password_login`.

**2. Vercel project**

Deploy the branch as a Preview deployment. `HOST_ALIASES` is ignored in Production on purpose. Set the function region to Mumbai (`bom1`). You need two hostnames on the branch: one to act as tenant A and one for the platform.

| Variable | Value |
| --- | --- |
| `SUPABASE_URL` | Project URL |
| `SUPABASE_PUBLISHABLE_KEY` | Publishable key |
| `SUPABASE_SECRET_KEY` | Secret key. Mark it sensitive |
| `SEND_SMS_HOOK_SECRET` | The hook secret, starting `v1,whsec_`. Mark it sensitive |
| `SMS_PROVIDER` | `console` for testing. It is refused in Production |
| `PLATFORM_HOST` | The platform hostname, without `https://`. It always works, also after the admin connects another domain in `/admin/address` |
| `PLATFORM_NAME` | The platform's name until its admin sets one in `/admin/address` |
| `HOST_ALIASES` | Preview only: `your-tenant-test-host=namuna.localhost` |
| `HOSTING_TOKEN` | Not needed when the platform admin saves the token under **Keys and connections**. Optional: a Vercel access token for the team that owns this project. Without it the Domain screen says it is switched off. Mark it sensitive |
| `HOSTING_PROJECT_ID` | Vercel project ID, under the project's Settings, General |
| `HOSTING_TEAM_ID` | Vercel team ID, under the team's Settings, General. Leave out for a personal account |
| `JOB_SECRET` | A long random text. It wakes the message sender. Mark it sensitive |
| `PUSH_PUBLIC_KEY`, `PUSH_PRIVATE_KEY`, `PUSH_CONTACT` | For notifications. Make the pair with `npx web-push generate-vapid-keys` and never change it afterwards: every phone would have to switch notifications on again. The contact is `mailto:` and an address you read |
| `WHATSAPP_...` | Optional, see `docs/WHATSAPP.md`. Without them staff send links from their own WhatsApp |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | Optional: test keys, starting `rzp_test_`. Without them buying is closed. Mark the two secrets sensitive |
| `DESIGN_PREVIEW` | Preview only, optional: `1` shows the two design screens |

If Vercel's Deployment Protection is on, it blocks Supabase's calls to the login hook and to the message sender. Test numbers still work; reminders and most notifications do not.

**3. The message sender**

The database wakes the app every minute while messages are waiting. Tell it where, once, in the SQL editor. The second value is `JOB_SECRET`:

```sql
select vault.create_secret('https://YOUR_PLATFORM_HOST/api/hooks/send-messages', 'sender_url');
-- The public first page that a job opens every four minutes so the server does not sleep. Leave out when it is the same host.
select vault.create_secret('https://YOUR_PUBLIC_HOST', 'awake_url');
select vault.create_secret('THE_JOB_SECRET', 'sender_secret');
```

On your own computer this is not set up. Messages that a tap causes still go out at once; to send reminders by hand:

```bash
curl -X POST -H "Authorization: Bearer $(grep ^JOB_SECRET= .env.local | cut -d= -f2-)" http://localhost:3000/api/hooks/send-messages
```

**4. Razorpay, test mode**

1. In the Razorpay dashboard, switch to Test Mode and make an API key.
2. Add a webhook to `https://YOUR_PLATFORM_HOST/api/hooks/razorpay` with a secret you make up, and the events `payment.captured`, `payment.failed`, `order.paid` and `refund.processed`.
3. In the platform admin, **Menu**, **Price and billing**, save a price and the seller details. Buying opens after that.

New tenants get `their-name.YOUR_PLATFORM_HOST`, so that needs a wildcard domain on Vercel. A platform on `something.vercel.app` cannot have one, so there tenants get `something-their-name.vercel.app`. The app connects it by itself when a Vercel token is saved under **Keys and connections** and `HOSTING_PROJECT_ID` is set; otherwise add each address by hand in the Vercel project, under Domains.

## Live project, later

Load `reference.sql` only. Do not add test numbers. The first platform admin is added by hand, once, after that person exists under Authentication, Users:

```sql
insert into public.platform_admins (user_id) select id from auth.users where phone = '91XXXXXXXXXX';
```

The app cannot serve real users yet. See `docs/GO-LIVE.md`.
