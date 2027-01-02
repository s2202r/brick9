# brick9 on the shared VPS

Everything about how this app and its database run on the VPS is in this folder. `./deploy.sh` in `/opt/apps/brick9` pulls the repo and applies it.

| Setting | Value |
| --- | --- |
| Address | `9ft.in`, `www.9ft.in` (sends to `9ft.in`), `<dealer>.9ft.in`, and every domain a dealer connects |
| App | `brick9-api:3000`, on the external network `infra`. `512m`, 1 CPU |
| Database | `brick9-db` (`1g`), `brick9-auth`, `brick9-rest`, `brick9-storage`, `brick9-gateway`, on a network of their own. No port is open |
| Memory in use | about 350 MB at rest, 600 MB when busy. The limits add up to 2.2 GB |
| Disk | images about 4.5 GB, then the data |
| Data | `/opt/apps/brick9/data`, backups in `/opt/backups/brick9_*` |
| Branch | `claude/happy-pascal-r01b86` (in `bootstrap.sh`, or `BRANCH=... ./deploy.sh`) |

**Why not the shared `infra-postgres`?** The app is built on Supabase: login, files, row security, jobs inside the database and the vault for the admin's keys. Those need extensions and roles the shared Postgres does not have, and it runs version 16 where this app's data is version 17. So the app brings Supabase's own open-source images, without the heavy parts it does not use. Redis and Caddy stay shared. Crew's backup does not cover this database; `backup.sh` here does.

## Moving in, step by step

The site on Vercel keeps running until step 6.

**1. Folder and settings**

```bash
mkdir -p /opt/apps/brick9 && cd /opt/apps/brick9
```

```bash
git clone --depth 1 -b claude/happy-pascal-r01b86 https://github.com/s2202r/brick9.git repo && cp repo/deploy/bootstrap.sh deploy.sh && chmod +x deploy.sh && cp repo/deploy/env.example .env && chmod 600 .env
```

```bash
nano .env
```

`PLATFORM_HOST` and `SERVER_IP` are filled in already. The passwords of the database are made by the script, and the admin's login in step 3.

**2. First deploy.** Works before DNS points here. It makes an empty database and starts everything.

```bash
./deploy.sh
```

**3. Move the data.** Three values from the Supabase project `brick9-test`:

| Name | Where |
| --- | --- |
| `SOURCE_DB_URL` | **Connect**, **Session pooler** (not Direct, which needs IPv6), with the database password in it. Forgotten: Database, Settings, Reset database password. A `@ : / # ?` in the password must be written as `%40 %3A %2F %23 %3F` |
| `SOURCE_URL` | Project Settings, Data API: `https://....supabase.co` (a `/rest/v1/` behind it does no harm) |
| `SOURCE_SECRET_KEY` | Project Settings, API Keys, secret key |

```bash
(umask 077; printf 'SOURCE_DB_URL=\nSOURCE_URL=\nSOURCE_SECRET_KEY=\n' > move.env) && nano move.env
```

```bash
repo/deploy/move-from-supabase.sh
```

It only reads the hosted project, writes here all or nothing, and compares the number of rows and every file. Until DNS changes it can be run again with `--again` to take the newest data; after that never, because it replaces what is here. What moves: all tables, logins, photos, papers and the keys the admin saved. What does not: who is logged in. Everybody logs in once more.

**Then make yourself the admin**, with your own mobile number, country code first:

```bash
repo/deploy/admin.sh 91XXXXXXXXXX
```

It prints a code, tries the login itself, and ends the admin right of the sample number, which stands in this public repo. Run it again for a new code, or when the admin cannot log in. The login screen says "code sent" for every number, also for one that is not the admin's, so that nobody can find out who is.

A dealer whose address ends in `.vercel.app` and who has not moved yet gets `<name>.9ft.in`; the script prints it.

**4. Caddy**, in the Crew repo's `deploy/infra/Caddyfile`. Add `on_demand_tls` to the block with `email` that is already at the top:

```
{
    email admin@mycrew.co.in
    on_demand_tls {
        ask http://brick9-api:3000/api/hooks/certificate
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

# Every other name: dealers' addresses and their own domains. Each gets its
# certificate on the first visit, once the app says that it knows the name.
# Names with a block of their own in this file (Crew's) are not touched.
https:// {
    tls {
        on_demand
    }
    header Strict-Transport-Security max-age=31536000
    reverse_proxy brick9-api:3000
}
```

Only one app on this VPS can have such a block for every other name.

**5. DNS of `9ft.in`.** These replace the lines that point to Vercel. Lower their TTL to 300 a day before.

```
@    A    147.79.68.207    300
www  A    147.79.68.207    300
*    A    147.79.68.207    300
```

Delete the old `www` and `*` CNAME lines and any other `@` A or AAAA line. Email lines (MX, TXT) stay. If people used the old site since step 3, run the move once more with `--again` just before this.

**6. When `dig 9ft.in +short` shows `147.79.68.207`**, run `./deploy.sh` in `/opt/apps/crew`, then make Caddy read the file. `docker compose up` does not do that when only the Caddyfile changed:

```bash
docker exec infra-caddy caddy validate --config /etc/caddy/Caddyfile && docker exec infra-caddy caddy reload --config /etc/caddy/Caddyfile
```

The site is away from the moment DNS changes until the certificate is there, usually a minute or two.

**7. Look at it:** `https://9ft.in`, `https://www.9ft.in`, one dealer's address with its photos, a login at `https://9ft.in/admin/login`. Then:

- Save an email or SMS company's key in `/admin/integrations`. Until then only the numbers in `LOGIN_TEST_NUMBERS` can log in. Once real codes arrive, empty that line and deploy.
- Delete `move.env`.
- Close the old site, or people go on entering data there: pause the project in Vercel and, after some days, in Supabase (Project Settings, General, Pause).
- Webhooks of Razorpay and WhatsApp, when in use, go to `https://9ft.in/api/hooks/...`.
- Set up `BACKUP_REMOTE` (below).

## Dealers' own domains

The dealer opens Menu, Domain, types `dealer.in` and sees two lines to add where the domain was bought:

```
@    A    147.79.68.207
www  A    147.79.68.207
```

"Check now" looks at the DNS and opens the site over https, which makes Caddy fetch the certificate. Nothing has to be done on the VPS. The platform admin sees all domains in `/admin/domains`, and connects more domains of the platform in `/admin/address` the same way. No Vercel token is needed.

- A line besides these (a second A, or an AAAA) would send some visitors elsewhere, so the check refuses it.
- Domains behind Cloudflare: the cloud must be grey ("DNS only").
- Let's Encrypt gives at most 50 new certificates a week under one domain. That limits new `<dealer>.9ft.in` addresses, not dealers' own domains.

## Every day

```bash
cd /opt/apps/brick9 && ./deploy.sh
```

It pulls the branch, builds the new image while the old one goes on serving, applies new files in `supabase/migrations` (each one wholly or not at all), swaps the app (a few seconds away), checks that a page from the database opens, writes `.last-deploy` and removes old images and build cache. After a change in `.env`, run it too.

**Going back.** `deploy.sh` prints the command at the end. It calls the script inside `repo/`, because the wrapper would pull the newest commit again. Database changes are not undone; older code runs with them.

**Memory.** A build takes about 2 GB for a minute or two. If the VPS is short of it, add swap.

**SQL by hand**

```bash
docker exec -it brick9-db psql -U postgres -h 127.0.0.1
```

## Backups

`deploy.sh` puts `backup.sh` in cron: every night at 08:15 IST (02:45 UTC), kept for 14 days. One file holds the database, all files, the vault's key and both env files. **Whoever has that file has everything**, so keep it private.

All of that is on the VPS's one disk. For a copy elsewhere set up [rclone](https://rclone.org) with any storage and name it in `.env`, such as `BACKUP_REMOTE=offsite:brick9`. This is the one thing hosted Supabase did and nobody does here until you set it.

```bash
/opt/apps/brick9/repo/deploy/backup.sh
```

Restore one once, to know that it works. It asks first, and keeps what was there:

```bash
/opt/apps/brick9/repo/deploy/restore.sh /opt/backups/brick9_<time>.tar.gz
```

On a new VPS: do step 1, put `.env` back from the backup, and run `restore.sh`.

The images of the database and its services have fixed versions in `brick9-compose.yml`. Take a backup before changing one. A change of Postgres from 17 to 18 needs a proper upgrade, not a new number.

## Private repo

The repo is public, so the server needs no key. Once it is private: make a key on the VPS, add its public half to this repo under Settings, Deploy keys (GitHub does not accept Crew's key a second time), name it in `/root/.ssh/config`

```
Host github-brick9
    HostName github.com
    IdentityFile /root/.ssh/brick9
    IdentitiesOnly yes
```

and set `REPO_URL` in `/opt/apps/brick9/deploy.sh` and in `deploy/bootstrap.sh` to `git@github-brick9:s2202r/brick9.git`, then `git -C repo remote set-url origin` to the same.
