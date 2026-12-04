# Shared settings for the Tokyo -> Frankfurt cutover. Source it: `. scripts/region-move/env.sh`
# Asks once per shell for the two database passwords and the Supabase access token.
OLD_REF=zvoijyneresvkadpprel
NEW_REF=nzuaubfalileuihehlso
OLD_HOST=aws-1-ap-northeast-1.pooler.supabase.com
NEW_HOST=aws-0-eu-central-1.pooler.supabase.com
IMG=public.ecr.aws/supabase/postgres:17.12.0.006
W=/root/frankfurt/cutover
mkdir -p "$W"

if [ -z "$OLDPW" ]; then read -rsp "Tokyo DB password: " OLDPW; echo; fi
if [ -z "$NEWPW" ]; then read -rsp "Frankfurt DB password: " NEWPW; echo; fi
if [ -z "$SUPABASE_ACCESS_TOKEN" ]; then read -rsp "Supabase access token: " SUPABASE_ACCESS_TOKEN; echo; fi
export OLDPW NEWPW SUPABASE_ACCESS_TOKEN

OLD() { docker run --rm -i -v "$W:/w" -e PGPASSWORD="$OLDPW" "$IMG" psql "host=$OLD_HOST port=5432 user=postgres.$OLD_REF dbname=postgres sslmode=require" -v ON_ERROR_STOP=1 "$@"; }
NEW() { docker run --rm -i -v "$W:/w" -e PGPASSWORD="$NEWPW" "$IMG" psql "host=$NEW_HOST port=5432 user=postgres.$NEW_REF dbname=postgres sslmode=require" -v ON_ERROR_STOP=1 "$@"; }
OLD_PGDUMP() { docker run --rm -v "$W:/w" -e PGPASSWORD="$OLDPW" "$IMG" pg_dump "host=$OLD_HOST port=5432 user=postgres.$OLD_REF dbname=postgres sslmode=require" "$@"; }
sql_list() { python3 -c 'import sys;print(",".join("'"'"'"+l.strip().replace("'"'"'","'"'"''"'"'")+"'"'"'" for l in open(sys.argv[1]) if l.strip()) or "NULL")' "$1"; }
enc() { python3 -c 'import sys,urllib.parse;print(urllib.parse.quote(sys.argv[1],safe=""))' "$1"; }
OLD_URL="postgresql://postgres.$OLD_REF:$(enc "$OLDPW")@$OLD_HOST:5432/postgres"
