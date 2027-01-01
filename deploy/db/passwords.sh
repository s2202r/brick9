#!/bin/sh
# Runs once, when the database is empty. Gives the service accounts of the image their password.
set -eu
psql -v ON_ERROR_STOP=1 -v pw="$POSTGRES_PASSWORD" -U supabase_admin -d postgres <<'SQL'
alter user postgres with password :'pw';
alter user authenticator with password :'pw';
alter user supabase_auth_admin with password :'pw';
alter user supabase_storage_admin with password :'pw';
SQL
