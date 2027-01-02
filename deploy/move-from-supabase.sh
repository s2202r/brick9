#!/usr/bin/env bash
# deploy/move-from-supabase.sh — copies everything from the hosted Supabase project to this server:
# all tables, all logins, the admin's saved keys, every photo and paper.
# The hosted project is only read. Everybody logs in once more afterwards.
#
# Needs /opt/apps/brick9/move.env (see deploy/README.md):
#   SOURCE_DB_URL, SOURCE_URL, SOURCE_SECRET_KEY
#
# It REPLACES what is in the database here. So it runs once; a second time only with --again.

set -euo pipefail
source "$(dirname "$(readlink -f "$0")")/lib.sh"
cd "$PROJECT_DIR"
[[ -f move.env ]] || die "$PROJECT_DIR/move.env is missing."
chmod 600 move.env
SOURCE_DB_URL=$(value_in move.env SOURCE_DB_URL); SOURCE_URL=$(value_in move.env SOURCE_URL); SOURCE_SECRET_KEY=$(value_in move.env SOURCE_SECRET_KEY)
[[ -n "$SOURCE_DB_URL" && -n "$SOURCE_URL" && -n "$SOURCE_SECRET_KEY" && "$SOURCE_DB_URL$SOURCE_URL$SOURCE_SECRET_KEY" != *"<"* ]] || die "Fill in all three lines of move.env."
# Supabase shows this address with /rest/v1/ behind it in some places. Only the part before that is wanted.
SOURCE_URL=$(sed -E 's#^(https?://[^/]+).*#\1#' <<<"$SOURCE_URL")
[[ "$SOURCE_URL" =~ ^https?://[^/[:space:]]+$ ]] || die "SOURCE_URL in move.env must look like https://abcd.supabase.co"
export SOURCE_DB_URL SOURCE_URL SOURCE_SECRET_KEY
PLATFORM_HOST=$(env_value PLATFORM_HOST)
[[ -n "$(docker ps -q -f name="^$APP-db\$")" ]] || die "The database is not running. Run ./deploy.sh first."
if [[ -f .moved && "${1:-}" != "--again" ]]; then
  die "The data was moved on $(cat .moved). Running this again throws away everything entered here since. If you mean that: $0 --again"
fi

source_db() { docker exec -i -e SOURCE_DB_URL "$APP-db" sh -c 'exec psql -X -q -v ON_ERROR_STOP=1 "$SOURCE_DB_URL" "$@"' sh "$@"; }
umask 077
TMP=$(mktemp -d "$PROJECT_DIR/.move.XXXXXX")
trap 'rm -rf "$TMP"' EXIT

echo "▶ Looking at both databases..."
LIST='select version from supabase_migrations.schema_migrations order by 1'
source_db -At -c "$LIST" > "$TMP/theirs" || die "The hosted database does not answer. Check SOURCE_DB_URL."
db -At -c "$LIST" > "$TMP/ours"
ahead=$(comm -23 <(sort "$TMP/theirs") <(sort "$TMP/ours"))
[[ -z "$ahead" ]] || die "The hosted database has changes this server does not know: $ahead. Deploy the newest code first."

echo "▶ Backup of what is here now..."
"$REPO_DIR/deploy/backup.sh"

echo "▶ Reading the hosted database..."
# (Not named COLUMNS: bash keeps the width of the terminal in that.)
# Login tables belong to Supabase and may differ by version, so only the columns both sides have are copied.
COLUMN_LIST="select string_agg(quote_ident(column_name), E'\n' order by column_name) from information_schema.columns where table_schema = 'auth' and is_generated = 'NEVER' and table_name ="
{
  echo "set session_replication_role = replica;"   # the rows are complete; no trigger may add to them
  cat <<'SQL'
do $$ begin
  execute (select 'truncate ' || string_agg(format('%I.%I', schemaname, tablename), ', ') || ', auth.users, auth.identities cascade' from pg_tables where schemaname in ('public', 'private'));
end $$;
SQL
  docker exec -e SOURCE_DB_URL "$APP-db" sh -c 'exec pg_dump --data-only --no-owner --no-privileges --schema=public --schema=private "$SOURCE_DB_URL"' 2> "$TMP/notes" || { cat "$TMP/notes" >&2; exit 1; }
  for table in users identities; do
    columns=$(comm -12 <(source_db -At -c "$COLUMN_LIST '$table'" | sort) <(db_admin -At -c "$COLUMN_LIST '$table'" | sort) | paste -sd, -)
    [[ "$columns" == *id* ]] || { echo "ERROR: The columns of auth.$table could not be read. Nothing was changed here." >&2; exit 1; }
    echo "copy auth.$table ($columns) from stdin;"
    source_db -c "copy (select $columns from auth.$table) to stdout"
    echo '\.'
  done
  # Keys the admin saved. They lie encrypted with each server's own key, so they are opened there and closed again here.
  echo "create temporary table moved_keys (name text, secret text, description text);"
  echo "copy moved_keys from stdin;"
  source_db -c "copy (select name, decrypted_secret, description from vault.decrypted_secrets where name not in ('sender_url', 'sender_secret', 'awake_url')) to stdout"
  echo '\.'
  echo "delete from vault.secrets where name in (select name from moved_keys);"
  echo "select vault.create_secret(secret, name, coalesce(description, '')) from moved_keys;"
} > "$TMP/all.sql"   # no "|| die" here: inside such a block bash would no longer stop at an error

echo "▶ Writing it here, all or nothing..."
db_admin -1 < "$TMP/all.sql" >/dev/null || die "Nothing was changed here."

# A dealer whose free address is the hosting provider's cannot be reached here under it.
db_admin -1 -At -v host="$PLATFORM_HOST" <<'SQL'
create temporary table moving as select t.id, t.slug || '.' || :'host' as address from public.tenants t
  where exists (select 1 from public.tenant_domains d where d.tenant_id = t.id and d.kind = 'preview' and d.hostname like '%.vercel.app' and d.moved_to is null);
insert into public.tenant_domains (tenant_id, hostname, kind, status) select id, address, 'preview', 'verified' from moving on conflict (hostname) do nothing;
select '  -> new address: https://' || m.address || coalesce(nullif(public.finish_address_move(m.id, m.address)::text, ''), '') from moving m;
analyze;
notify pgrst, 'reload schema';
SQL

echo "▶ Comparing row counts..."
COUNT="select format('select %L, count(*) from %I.%I', schemaname || '.' || tablename, schemaname, tablename) from pg_tables where schemaname in ('public', 'private') or (schemaname = 'auth' and tablename in ('users', 'identities')) order by 1"
# tenant_domains and audit_logs may have grown by the new addresses above.
counts() { "$1" -At -c "$COUNT" | sed 's/$/;/' | "$1" -At | grep -vE '^public\.(tenant_domains|audit_logs?)\|' | grep -v '|0$' | sort; }
if diff <(counts source_db) <(counts db_admin) > "$TMP/diff"; then echo "  ✅ $(counts db_admin | awk -F'|' '{s+=$2} END {print s}') rows, the same on both sides"
else cat "$TMP/diff"; echo "  ⚠  These counts differ (< hosted, > here). Somebody may have used the hosted site meanwhile."; fi

echo "▶ Copying photos and papers..."
source_db -At -c "select coalesce(json_agg(json_build_object('bucket', bucket_id, 'path', name, 'size', (metadata->>'size')::bigint, 'type', metadata->>'mimetype', 'cache', metadata->>'cacheControl')), '[]') from storage.objects where metadata is not null" > "$TMP/files.json"
TARGET_KEY=$(value_in generated.env SERVICE_KEY)
export TARGET_KEY
docker run --rm -i --network "$APP" -e SOURCE_URL -e SOURCE_SECRET_KEY -e TARGET_KEY -v "$TMP/files.json:/tmp/files.json:ro" -u 0 "$IMAGE" node --input-type=module - < "$REPO_DIR/deploy/move-files.mjs"

date -Iseconds > .moved
echo ""
echo "✅ Moved. Now take the three SUPABASE_ lines out of .env if they are there, run ./deploy.sh, and delete move.env."
