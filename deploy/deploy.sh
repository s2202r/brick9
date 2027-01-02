#!/usr/bin/env bash
# deploy/deploy.sh — one-command deploy of brick9 (9ft.in) on the shared VPS.
#
# Run /opt/apps/brick9/deploy.sh (the bootstrap wrapper): it pulls the repo and
# then exec's this script. Running this file directly deploys whatever commit
# is checked out in repo/, which is how a rollback works.
#
# The shared Caddy belongs to the Crew repo. This script never changes it.
#
# Stays on the VPS, never in git:
#   .env           yours
#   generated.env  secrets this script made for the database. Losing it locks the data
#   data/          the database, every photo and paper, the key of the vault

set -euo pipefail
source "$(dirname "$(readlink -f "$0")")/lib.sh"
PORT=3000
CONTAINER="$APP-api"

[[ -d "$REPO_DIR/.git" ]] || die "$REPO_DIR is not a git checkout. Run the bootstrap wrapper first."
[[ -f "$PROJECT_DIR/.env" ]] || die "$PROJECT_DIR/.env is missing. Copy deploy/env.example, fill it in, retry."
cd "$PROJECT_DIR"
chmod 600 .env

PLATFORM_HOST=$(env_value PLATFORM_HOST)
[[ "$PLATFORM_HOST" =~ ^[a-z0-9.-]+$ ]] || die "PLATFORM_HOST in .env must be a bare name such as 9ft.in."
[[ "$(env_value SERVER_IP)" =~ ^[0-9]+(\.[0-9]+){3}$ ]] || die "SERVER_IP in .env must be this server's public IPv4 address."
# All three or none: half a hosted project would mix two databases.
hosted=0
for name in SUPABASE_URL SUPABASE_PUBLISHABLE_KEY SUPABASE_SECRET_KEY; do [[ -z "$(env_value $name)" ]] || hosted=$((hosted + 1)); done
[[ $hosted -eq 0 || $hosted -eq 3 ]] || die "Fill in all three SUPABASE_ lines in .env, or none of them."

AFTER_SHA=$(git -C "$REPO_DIR" rev-parse --short HEAD)
BEFORE_SHA="none"
[[ -f .last-deploy ]] && BEFORE_SHA=$(cat .last-deploy)
STARTED_AT=$(date -Iseconds)
ROLLBACK="git -C $REPO_DIR fetch --depth 50 origin && git -C $REPO_DIR reset --hard $BEFORE_SHA && $REPO_DIR/deploy/deploy.sh"

echo ""
echo "▶ Deploying $BEFORE_SHA → $AFTER_SHA"

# ─── 1. Shared infra must be running ───────────────────────────────────
docker network inspect infra >/dev/null 2>&1 || die "Docker network 'infra' is missing. Run ./deploy.sh in /opt/apps/crew first."
[[ -n "$(docker ps -q -f name='^infra-caddy$')" ]] || echo "⚠  infra-caddy is not running: the site will not open from outside."

# ─── 2. Secrets of the database, once ──────────────────────────────────
mkdir -p data/db data/files
chmod 700 data
if [[ ! -f generated.env ]]; then
  [[ -z "$(ls -A data/db)" ]] || die "generated.env is missing, but data/db holds a database that needs it. Take it from a backup."
  echo "▶ Making secrets for a new database..."
  (umask 077; docker run --rm -i --network none node:22-alpine node --input-type=module - < "$REPO_DIR/deploy/keys.mjs" > generated.env.new)
  grep -q '^GEN_PUSH_PRIVATE_KEY=' generated.env.new || die "The secrets could not be made."
  mv generated.env.new generated.env
fi
chmod 600 generated.env
if [[ ! -f data/vault.key ]]; then
  value_in generated.env VAULT_KEY | tr -d '\n' > data/vault.key
  chown 100:101 data/vault.key   # "postgres" inside the database image
  chmod 400 data/vault.key
fi

# ─── 3. Build. A failed build leaves everything as it is ───────────────
echo ""
echo "▶ Building $CONTAINER image..."
"${COMPOSE[@]}" build

# ─── 4. Database ───────────────────────────────────────────────────────
echo ""
echo "▶ Starting the database and its services (the first time takes some minutes)..."
"${COMPOSE[@]}" up -d --wait --wait-timeout 300 "$APP-db" "$APP-auth" "$APP-storage" "$APP-rest" "$APP-gateway" \
  || { docker logs "$APP-db" --tail 30; docker logs "$APP-auth" --tail 10; docker logs "$APP-storage" --tail 10; die "The database did not start."; }

db <<'SQL'
create schema if not exists supabase_migrations;
create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text);
SQL
# The same list the Supabase command line tool keeps, so either can be used.
done_before=$(db -At <<<'select version from supabase_migrations.schema_migrations')
count=0
for file in "$REPO_DIR"/supabase/migrations/*.sql; do
  base=$(basename "$file" .sql); version=${base%%_*}
  grep -qx "$version" <<<"$done_before" && continue
  # Each file and its note in the list are one transaction: all of it, or nothing.
  { cat "$file"; echo; echo "insert into supabase_migrations.schema_migrations (version, name) values ('$version', '${base#*_}');"; } | db -1 >/dev/null \
    || die "Database change $base failed. Nothing of it was kept, and the running app was not touched."
  count=$((count + 1))
done
echo "  -> $count database change(s) applied."
if [[ -z "$done_before" ]]; then
  db -1 < "$REPO_DIR/supabase/seeds/reference.sql" >/dev/null
  echo "  -> New database: reference data loaded."
fi

# The database wakes the app when a message waits. From container to container, so neither DNS nor Caddy is needed.
JOB_SECRET=$(secret JOB_SECRET GEN_JOB_SECRET)
[[ "$JOB_SECRET" =~ ^[A-Za-z0-9_+/=-]{16,}$ ]] || die "JOB_SECRET must be 16 or more letters and digits."
db -1 >/dev/null <<SQL
delete from vault.secrets where name in ('sender_url', 'sender_secret', 'awake_url');
select vault.create_secret('http://$CONTAINER:$PORT/api/hooks/send-messages', 'sender_url'), vault.create_secret('$JOB_SECRET', 'sender_secret');
SQL

# ─── 5. Swap the app ───────────────────────────────────────────────────
echo ""
echo "▶ Replacing $CONTAINER container..."
"${COMPOSE[@]}" up -d --force-recreate --no-deps "$APP-gateway" "$CONTAINER"

failed() {
  echo ""
  echo "❌ DEPLOY FAILED — $1. Last 80 log lines:"
  docker logs "$CONTAINER" --tail 80
  echo ""
  [[ "$BEFORE_SHA" == "none" ]] || echo "Rollback: $ROLLBACK"
  exit 1
}
ask() { docker exec "$CONTAINER" wget -qO- -T 10 --header "Host: $PLATFORM_HOST" "http://127.0.0.1:$PORT$1" >/dev/null 2>&1; }

echo ""
echo "▶ Waiting for $CONTAINER to go green..."
HEALTH_OK=0
for i in {1..30}; do
  if ask /robots.txt; then
    echo "  ✅ Healthy after ${i}×2s"
    HEALTH_OK=1
    break
  fi
  sleep 2
done
[[ $HEALTH_OK -eq 1 ]] || failed "no answer in 60s"
# This page reads the database, so it proves that the two find each other.
# After a restart the database's services may need a little longer than the app.
DB_OK=0
for i in {1..12}; do
  if ask /dealers; then DB_OK=1; break; fi
  sleep 5
done
[[ $DB_OK -eq 1 ]] || { docker logs "$APP-rest" --tail 10; failed "the server runs, but a page that reads the database does not open"; }
if [[ $hosted -eq 3 ]]; then
  echo "  ✅ The database answers"
  echo "  ⚠  The app still reads the HOSTED Supabase project, because .env names one. See \"Move the data\" in deploy/README.md."
else
  echo "  ✅ The database on this server answers"
fi

echo "$AFTER_SHA" > .last-deploy

# ─── 6. Nightly backup (02:45 UTC, 08:15 IST), installed once ──────────
if ! crontab -l 2>/dev/null | grep -qF "$REPO_DIR/deploy/backup.sh"; then
  (crontab -l 2>/dev/null; echo "45 2 * * * $REPO_DIR/deploy/backup.sh >>/var/log/$APP-backup.log 2>&1") | crontab -
  echo "  -> Added the nightly backup."
fi

# ─── 7. Disk hygiene, only after a healthy deploy ──────────────────────
echo ""
echo "▶ Pruning dangling images + stale build cache..."
docker image prune -f >/dev/null || true
docker builder prune -f --filter 'until=168h' --keep-storage=2g >/dev/null || true

echo ""
echo "================================================================"
echo "  DEPLOY OK"
echo "  commit:  $AFTER_SHA"
echo "  at:      $STARTED_AT"
echo "================================================================"
echo ""
echo "Watch live:  docker logs -f $CONTAINER"
echo "Disk check:  docker system df  |  df -h /"
[[ "$BEFORE_SHA" == "none" ]] || echo "Rollback:    $ROLLBACK"
