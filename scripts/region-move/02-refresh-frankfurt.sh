#!/usr/bin/env bash
# Replaces Frankfurt's database contents with a fresh copy of Tokyo, in one transaction:
# schema + data (supabase db dump), migration history, storage policies and auth triggers
# (outside the dump), then refreshes the Vault secrets. Cron jobs are handled by 04.
set -euo pipefail
D="$(cd "$(dirname "$0")" && pwd)"
. "$D/env.sh"
cd "$W"

if [ "${1:-}" != "--reuse-dump" ]; then
echo "== dumping Tokyo"
supabase db dump --db-url "$OLD_URL" -f "$W/schema.sql"
supabase db dump --db-url "$OLD_URL" --data-only --use-copy -f "$W/data.sql"
OLD_PGDUMP --schema=supabase_migrations --no-owner --no-privileges -f /w/migrations.sql
OLD -At -c "set search_path = pg_catalog; select format('create policy %I on %I.%I as %s for %s to %s%s%s;', policyname, schemaname, tablename, permissive, cmd, array_to_string(roles, ', '), coalesce(' using ('||qual||')', ''), coalesce(' with check ('||with_check||')', '')) from pg_policies where schemaname = 'storage' union all select pg_get_triggerdef(t.oid)||';' from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'auth' and not t.tgisinternal" > "$W/extras.sql"
fi
ls -la "$W"/*.sql

cat > "$W/wipe.sql" <<'SQL'
set session_replication_role = replica;
drop schema if exists public cascade;
drop schema if exists wa_gateway cascade;
drop schema if exists archive cascade;
drop schema if exists supabase_migrations cascade;
create schema public;
do $$
declare r record;
begin
  for r in select schemaname, tablename, policyname from pg_policies where schemaname = 'storage' loop
    execute format('drop policy %I on %I.%I', r.policyname, r.schemaname, r.tablename);
  end loop;
  for r in select schemaname, tablename from pg_tables
           where schemaname in ('auth', 'storage') and tablename not in ('schema_migrations', 'migrations')
             and has_table_privilege(format('%I.%I', schemaname, tablename), 'DELETE') loop
    execute format('delete from %I.%I', r.schemaname, r.tablename);
  end loop;
end $$;
SQL

DENY=$(NEW -At -c "select schemaname||'.'||tablename from pg_tables where schemaname in ('auth','storage') and not has_table_privilege(format('%I.%I', schemaname, tablename), 'INSERT')")
python3 "$D/filter_copy.py" "$W/data.sql" "$W/data_ok.sql" $DENY

echo "== wiping Frankfurt"
NEW --single-transaction -q -o /dev/null -f /w/wipe.sql > "$W/wipe.log" 2>&1 || { echo "WIPE FAILED:"; grep -m3 ERROR "$W/wipe.log"; exit 1; }
echo "== restoring into Frankfurt (one transaction; too many locks to include the wipe)"
echo "set session_replication_role = replica;" > "$W/pre.sql"
NEW --single-transaction -q -o /dev/null -f /w/pre.sql -f /w/schema.sql -f /w/data_ok.sql -f /w/migrations.sql -f /w/extras.sql > "$W/restore.log" 2>&1 || { echo "RESTORE FAILED (Frankfurt is empty, Tokyo untouched; rerun with --reuse-dump):"; grep -m3 ERROR "$W/restore.log"; exit 1; }
echo "restore OK"

echo "== refreshing Vault"
NEW -q -o /dev/null -c "delete from vault.secrets where name not in ('project_url', 'service_role_key', 'task_worker_anon_key')"
OLD -At -c "select format('select vault.create_secret(%L,%L,%L);', decrypted_secret, name, description) from vault.decrypted_secrets where name not in ('project_url', 'service_role_key', 'task_worker_anon_key')" | NEW -q --single-transaction -o /dev/null

echo "== compare (tokyo | frankfurt)"
Q="select (select count(*) from information_schema.tables where table_schema='public')||' tables, '||(select count(*) from auth.users)||' users, '||(select count(*) from storage.objects)||' files, '||(select count(*) from public.leads)||' leads, '||(select count(*) from public.chat_messages)||' msgs, '||(select count(*) from vault.secrets)||' vault, '||(select count(*) from supabase_migrations.schema_migrations)||' migrations, '||(select count(*) from pg_policies where schemaname='storage')||' storage policies'"
echo "tokyo:     $(OLD -At -c "$Q")"
echo "frankfurt: $(NEW -At -c "$Q")"
