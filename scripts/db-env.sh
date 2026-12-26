#!/usr/bin/env bash
# Runs the Supabase CLI with .env.local loaded, so the SMS hook secret matches the app's.
set -euo pipefail
cd "$(dirname "$0")/.."
if [ -f .env.local ]; then set -a; . ./.env.local; set +a; fi
exec npx supabase "$@"
