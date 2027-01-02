#!/usr/bin/env bash
# deploy/admin.sh <number> — makes this mobile number the platform admin, with a new fixed code.
# The number with country code, without +: deploy/admin.sh 919812345678
#
# For the first admin, and when the admin cannot log in. It logs in once itself, to be sure.
# The sample admin, whose number is in the public repo, stops being admin.
# The code is shown once, on this screen. Whoever knows it can open the admin panel.

set -euo pipefail
source "$(dirname "$(readlink -f "$0")")/lib.sh"
SAMPLE=919000000001
NUMBER="${1:-}"; NUMBER="${NUMBER#+}"
[[ "$NUMBER" =~ ^[1-9][0-9]{9,14}$ && "$NUMBER" != "$SAMPLE" ]] || die "Usage: $0 919812345678 (your own number, country code first, no + and no spaces)"
cd "$PROJECT_DIR"
[[ -z "$(env_value SUPABASE_URL)" ]] || die "The app still reads the hosted Supabase project. Take the three SUPABASE_ lines out of .env first."
[[ -n "$(docker ps -q -f name="^$APP-api\$")" && -n "$(docker ps -q -f name="^$APP-db\$")" ]] || die "The app is not running. Run ./deploy.sh first."

# ─── 1. The person and the right ───────────────────────────────────────
echo "▶ Making ...${NUMBER: -4} the platform admin..."
docker exec -i -e NUMBER="$NUMBER" "$APP-api" node --input-type=module - <<'JS'
const { SUPABASE_URL: url, SUPABASE_SECRET_KEY: key, NUMBER: phone } = process.env
const r = await fetch(`${url}/auth/v1/admin/users`, { method: 'POST', headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ phone, phone_confirm: true }) })
const body = await r.json()
if (!r.ok && body.error_code !== 'phone_exists') { console.error('ERROR: the login could not be made:', r.status, body.error_code ?? body.msg); process.exit(1) }
JS
db -1 >/dev/null <<SQL
insert into public.platform_admins (user_id) select id from auth.users where phone = '$NUMBER' on conflict do nothing;
delete from public.platform_admins where user_id in (select id from auth.users where phone = '$SAMPLE');
SQL
[[ "$(db -At <<<"select count(*) from public.platform_admins a join auth.users u on u.id = a.user_id where u.phone = '$NUMBER'")" == 1 ]] || die "The number did not become admin."

# ─── 2. A new fixed code. Other numbers in the line stay, the sample admin goes ──
CODE=$(printf '%06d' $(($(od -An -N4 -tu4 /dev/urandom) % 1000000)))
REST=$(env_value LOGIN_TEST_NUMBERS | tr ',' '\n' | tr -d ' ' | grep -E '^[0-9]+[:=][0-9]{6}$' | grep -vE "^($NUMBER|$SAMPLE)[:=]" | paste -sd, - || true)
NEW=$(mktemp "$PROJECT_DIR/.env.XXXXXX")   # private from the start
trap 'rm -f "$NEW"' EXIT
grep -v '^LOGIN_TEST_NUMBERS=' .env > "$NEW" || true
echo "LOGIN_TEST_NUMBERS=$NUMBER:$CODE${REST:+,$REST}" >> "$NEW"
chmod 600 "$NEW"
mv "$NEW" .env
echo "▶ Telling the login service..."
"${COMPOSE[@]}" up -d --wait --wait-timeout 90 "$APP-auth" >/dev/null 2>&1 || die "The login service did not start: docker logs $APP-auth"

# ─── 3. Log in once, as the app does ───────────────────────────────────
echo "▶ Trying the login..."
docker exec -i -e NUMBER="$NUMBER" -e CODE="$CODE" "$APP-api" node --input-type=module - <<'JS' || die "The number is admin, but the login does not work. See: docker logs $APP-auth --tail 30"
const { SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: key, NUMBER, CODE } = process.env
const post = async (path, body, token) => {
  const r = await fetch(`${url}/auth/v1/${path}`, { method: 'POST', headers: { apikey: key, Authorization: `Bearer ${token ?? key}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  const text = await r.text()
  if (!r.ok) { console.error(`  ${path.split('?')[0]}: ${r.status} ${text.slice(0, 200)}`); process.exit(1) }
  return text ? JSON.parse(text) : null
}
await post('otp', { phone: `+${NUMBER}` })
const { access_token } = await post('verify', { type: 'sms', phone: `+${NUMBER}`, token: CODE })
await post('logout?scope=local', {}, access_token)
JS
echo ""
echo "✅ The login works. https://$(env_value PLATFORM_HOST)/admin/login"
echo "   Number: ...${NUMBER: -4}"
echo "   Code:   $CODE   (keep it to yourself; it is also in .env)"
