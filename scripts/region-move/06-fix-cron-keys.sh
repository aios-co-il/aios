#!/usr/bin/env bash
# Some cron commands embed a Tokyo JWT (anon or service_role). Swap each for Frankfurt's.
set -euo pipefail
D="$(cd "$(dirname "$0")" && pwd)"
. "$D/env.sh"

keys() { curl -s -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" "https://api.supabase.com/v1/projects/$1/api-keys?reveal=true"; }
pick() { python3 -c 'import sys,json;print(next(k["api_key"] for k in json.load(sys.stdin) if k["name"]==sys.argv[1]))' "$1"; }
OA=$(keys "$OLD_REF" | pick anon); NA=$(keys "$NEW_REF" | pick anon)
OS=$(keys "$OLD_REF" | pick service_role); NS=$(keys "$NEW_REF" | pick service_role)

NEW -q -o /dev/null -v oa="$OA" -v na="$NA" -v os="$OS" -v ns="$NS" <<'SQL'
select cron.alter_job(jobid, command := replace(replace(command, :'oa', :'na'), :'os', :'ns'))
from cron.job where position(:'oa' in command) > 0 or position(:'os' in command) > 0;
SQL
NEW -At -v oa="$OA" -v os="$OS" -v na="$NA" -v ns="$NS" <<'SQL'
select 'jobs still holding a Tokyo key: '||count(*) from cron.job where position(:'oa' in command) > 0 or position(:'os' in command) > 0;
select 'jobs with an unknown JWT: '||count(*) from cron.job where command ~ 'eyJ' and position(:'na' in command) = 0 and position(:'ns' in command) = 0;
SQL
