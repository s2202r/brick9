#!/usr/bin/env bash
# deploy/deploy.sh — one-command deploy of brick9 (9ft.in) on the shared VPS.
#
# Run /opt/apps/brick9/deploy.sh (the bootstrap wrapper): it pulls the repo and
# then exec's this script. Running this file directly deploys whatever commit
# is checked out in repo/, which is how a rollback works.
#
# The shared Caddy, Postgres and Redis belong to the Crew repo. This script
# only checks that they are there; it never starts or changes them.
#
# Stays on the VPS, never in git:  /opt/apps/brick9/.env  and  secrets/

set -euo pipefail

APP="brick9"
PORT=3000
PROJECT_DIR="/opt/apps/$APP"
REPO_DIR="$PROJECT_DIR/repo"
CONTAINER="$APP-api"
COMPOSE=(docker compose -f "$REPO_DIR/deploy/$APP-compose.yml" --project-directory "$PROJECT_DIR")

die() { echo "ERROR: $*" >&2; exit 1; }
# One value from .env, without its quotes. Empty when it is not there.
env_value() { sed -nE "s/^$1=//p" "$PROJECT_DIR/.env" | tail -n 1 | sed -E 's/^"(.*)"$/\1/'; }

[[ -d "$REPO_DIR/.git" ]] || die "$REPO_DIR is not a git checkout. Run the bootstrap wrapper first."
[[ -f "$PROJECT_DIR/.env" ]] || die "$PROJECT_DIR/.env is missing. Copy deploy/env.example, fill it in, retry."

cd "$PROJECT_DIR"
chmod 600 .env
mkdir -p secrets uploads

for name in PLATFORM_HOST SUPABASE_URL SUPABASE_PUBLISHABLE_KEY SUPABASE_SECRET_KEY; do
  value=$(env_value "$name")
  [[ -n "$value" && "$value" != *"<"* ]] || die "$name in .env is empty or still a placeholder."
done
PLATFORM_HOST=$(env_value PLATFORM_HOST)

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

# ─── 2. Database in the shared Postgres — only when .env asks for one ──
# The app keeps its data in Supabase and does not read DATABASE_URL today.
DB_URL=$(env_value DATABASE_URL)
if [[ -n "$DB_URL" ]]; then
  echo ""
  echo "▶ Ensuring $APP DB + user exist..."
  APP_PW=$(echo "$DB_URL" | sed -nE 's|^postgresql://[^:]+:([^@]+)@.*|\1|p')
  # It is written into SQL below, so only plain characters may pass.
  [[ "$APP_PW" =~ ^[A-Za-z0-9_-]{16,}$ ]] || die "The password in DATABASE_URL must be 16 or more letters and digits (openssl rand -hex 24)."
  for _ in {1..15}; do
    docker exec infra-postgres pg_isready -U postgres >/dev/null 2>&1 && break
    sleep 2
  done
  docker exec -i infra-postgres psql -U postgres -v ON_ERROR_STOP=1 >/dev/null <<SQL
DO \$\$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = '$APP') THEN
    CREATE ROLE $APP WITH LOGIN PASSWORD '$APP_PW';
  END IF;
END
\$\$;
SELECT 'CREATE DATABASE ${APP}_production OWNER $APP'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = '${APP}_production')\gexec
SQL
  docker exec -i infra-postgres psql -U postgres -d "${APP}_production" -v ON_ERROR_STOP=1 >/dev/null <<SQL
CREATE EXTENSION IF NOT EXISTS pgcrypto;
GRANT ALL PRIVILEGES ON SCHEMA public TO $APP;
SQL
  echo "  -> DB + extensions OK."
fi

# ─── 3. Build, then swap. A failed build leaves the running one alone ──
echo ""
echo "▶ Building $CONTAINER image..."
"${COMPOSE[@]}" build

echo ""
echo "▶ Replacing $CONTAINER container..."
"${COMPOSE[@]}" up -d --force-recreate

# ─── 4. Healthcheck: the server answers, and a page that needs Supabase opens ──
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
ask /dealers || { sleep 5; ask /dealers; } || failed "the server runs, but a page that reads Supabase does not open (check SUPABASE_* in .env)"
echo "  ✅ Supabase answers"

echo "$AFTER_SHA" > "$PROJECT_DIR/.last-deploy"

# ─── 5. Disk hygiene, only after a healthy deploy ──────────────────────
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
