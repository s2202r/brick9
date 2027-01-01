# shellcheck shell=bash
# Shared by the scripts in this folder.
APP="brick9"
PROJECT_DIR="/opt/apps/$APP"
REPO_DIR="$PROJECT_DIR/repo"
BACKUP_DIR="/opt/backups"
IMAGE="$APP-api:local"
COMPOSE=(docker compose -f "$REPO_DIR/deploy/$APP-compose.yml" --project-directory "$PROJECT_DIR" --env-file "$PROJECT_DIR/generated.env" --env-file "$PROJECT_DIR/.env")

die() { echo "ERROR: $*" >&2; exit 1; }
# One value from an env file, without its quotes. Empty when it is not there.
value_in() { sed -nE "s/^$2=//p" "$1" | tail -n 1 | sed -E "s/^\"(.*)\"\$/\\1/; s/^'(.*)'\$/\\1/"; }
env_value() { value_in "$PROJECT_DIR/.env" "$1"; }
# The value in .env, or else the one that was made for this server.
secret() { local v; v=$(env_value "$1"); [[ -n "$v" ]] && echo "$v" || value_in "$PROJECT_DIR/generated.env" "$2"; }
# SQL from standard input. "postgres" owns the app's tables; "supabase_admin" may do everything.
db() { docker exec -i -e PGOPTIONS=-cclient_min_messages=warning "$APP-db" psql -X -q -v ON_ERROR_STOP=1 -U postgres -h 127.0.0.1 -d postgres "$@"; }
db_admin() { docker exec -i -e PGOPTIONS=-cclient_min_messages=warning "$APP-db" psql -X -q -v ON_ERROR_STOP=1 -U supabase_admin -d postgres "$@"; }
