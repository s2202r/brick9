# brick9 on the shared VPS

Everything about how this app runs on the VPS is in this folder. `./deploy.sh` in `/opt/apps/brick9` pulls the repo and applies it.

| Setting | Value |
| --- | --- |
| Address | `9ft.in`, `www.9ft.in` (sends to `9ft.in`), `<dealer>.9ft.in` |
| Container and port | `brick9-api:3000`, on the external network `infra` |
| Memory, CPU | `512m`, `1.0` (in `brick9-compose.yml`) |
| Branch | `claude/happy-pascal-r01b86` (in `bootstrap.sh`, or `BRANCH=... ./deploy.sh`) |
| Redis | not used. Index 1 is kept for this app |

**The data stays in Supabase.** Login, files, row security, scheduled jobs and key storage are Supabase services, and a plain Postgres does not have them. So the shared Postgres is not used, and its nightly backup does not cover this app: backups are a matter of the Supabase plan. `deploy.sh` can still create a `brick9` user and `brick9_production` database, and does so when `DATABASE_URL` is in `.env`. Leave it out today.

## Once: set up the VPS

**1. Before DNS changes**, while the site still runs on Vercel: a dealer whose address ends in `.vercel.app` can move to `<dealer>.9ft.in` under Menu, Domain. That screen needs Vercel and is closed on this server.

**2. Folder and secrets**

```bash
mkdir -p /opt/apps/brick9/{secrets,uploads} && cd /opt/apps/brick9
```

```bash
git clone --depth 1 -b claude/happy-pascal-r01b86 https://github.com/s2202r/brick9.git repo && cp repo/deploy/bootstrap.sh deploy.sh && chmod +x deploy.sh && cp repo/deploy/env.example .env && chmod 600 .env
```

```bash
nano .env
```

Vercel does not show secrets marked "sensitive" again, so take them from their source:

| Name | Where |
| --- | --- |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` | Supabase, Project Settings, API Keys |
| `JOB_SECRET` | Supabase SQL editor: `select decrypted_secret from vault.decrypted_secrets where name = 'sender_secret';` |
| `SEND_SMS_HOOK_SECRET` | Supabase, Authentication, Hooks |
| `PUSH_PUBLIC_KEY`, `PUSH_PRIVATE_KEY` | Your own copy. Without one make a new pair with `npx web-push generate-vapid-keys`; then everybody switches notifications on once more |

**3. First deploy.** It works before DNS points here:

```bash
./deploy.sh
```

**4. Caddy**, in the Crew repo's `deploy/infra/Caddyfile`. Add `on_demand_tls` to the block with `email` that is already at the top:

```
{
    email admin@mycrew.co.in
    on_demand_tls {
        ask http://127.0.0.1:9180/
    }
}
```

and these at the end:

```
9ft.in {
    header Strict-Transport-Security max-age=31536000
    reverse_proxy brick9-api:3000
}

www.9ft.in {
    redir https://9ft.in{uri} permanent
}

# Dealers. Each name gets its certificate on the first visit.
*.9ft.in {
    tls {
        on_demand
    }
    header Strict-Transport-Security max-age=31536000
    reverse_proxy brick9-api:3000
}

# Caddy asks here before it gets a certificate. The app knows its dealers and
# answers 404 for every other name, so nobody can use up Let's Encrypt's limit.
http://127.0.0.1:9180 {
    bind 127.0.0.1
    rewrite * /robots.txt
    reverse_proxy brick9-api:3000 {
        header_up Host {query.domain}
        # A name that only sends visitors on needs a certificate too.
        @moved status 3xx
        handle_response @moved {
            respond 200
        }
    }
}
```

Let's Encrypt gives at most 50 new certificates a week under one domain, so at most about 50 new dealers can open in a week. For more, a wildcard certificate is needed (Caddy with the DNS provider's plugin).

**5. DNS of `9ft.in`.** These replace the lines that point to Vercel. Lower their TTL to 300 a day before.

```
@    A    147.79.68.207    300
www  A    147.79.68.207    300
*    A    147.79.68.207    300
```

Delete the old `www` and `*` CNAME lines and any other `@` A or AAAA line. Email lines (MX, TXT) stay.

**6. When `dig 9ft.in +short` shows `147.79.68.207`**, run `./deploy.sh` in `/opt/apps/crew`, then make Caddy read the file. `docker compose up` does not do that when only the Caddyfile changed:

```bash
docker exec infra-caddy caddy validate --config /etc/caddy/Caddyfile && docker exec infra-caddy caddy reload --config /etc/caddy/Caddyfile
```

The site is away from the moment DNS changes until the certificate is there, usually a minute or two.

**7. Tell Supabase the new address.** In the SQL editor:

```sql
select vault.update_secret(id, 'https://9ft.in/api/hooks/send-messages') from vault.secrets where name = 'sender_url';
select vault.update_secret(id, 'https://9ft.in') from vault.secrets where name = 'awake_url';
```

In Authentication, Hooks, set the Send SMS address to `https://9ft.in/api/hooks/send-sms`. Razorpay and WhatsApp webhooks, when they are in use, go to `https://9ft.in/api/hooks/...` too.

**8. Look at it:** `https://9ft.in`, `https://www.9ft.in`, one dealer's address, a login at `https://9ft.in/admin/login`.

## Every day

```bash
cd /opt/apps/brick9 && ./deploy.sh
```

It pulls the branch, builds the new image while the old one goes on serving, swaps them (a few seconds away), checks that the server answers and that a page from Supabase opens, writes `.last-deploy` and removes old images and build cache. A failed build changes nothing. After a change in `.env`, run it too.

Database changes are not part of it. Send new files in `supabase/migrations` to Supabase first (`docs/SETUP.md`).

**Going back.** `deploy.sh` prints the command at the end. It calls the script inside `repo/`, because the wrapper would pull the newest commit again.

**Memory.** A build takes about 2 GB for a minute or two. If the VPS is short of it, add swap.

## Not on this server yet

Dealers' **own** domains (such as `dealer.in`). The app connects those through Vercel, so the screen says it is not open. Leave `HOSTING_*` empty: with them the app would send dealers' domains to Vercel.

## Private repo

The repo is public, so the server needs no key. Once it is private: make a key on the VPS, add its public half to this repo under Settings, Deploy keys (GitHub does not accept Crew's key a second time), name it in `/root/.ssh/config`

```
Host github-brick9
    HostName github.com
    IdentityFile /root/.ssh/brick9
    IdentitiesOnly yes
```

and set `REPO_URL` in `/opt/apps/brick9/deploy.sh` and in `deploy/bootstrap.sh` to `git@github-brick9:s2202r/brick9.git`, then `git -C repo remote set-url origin` to the same.
