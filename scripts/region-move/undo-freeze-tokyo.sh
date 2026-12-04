#!/usr/bin/env bash
# Rollback: turns back on, in Tokyo, the cron jobs 01-freeze-tokyo.sh turned off.
set -euo pipefail
. "$(dirname "$0")/env.sh"

OLD -q -o /dev/null -c "select cron.alter_job(jobid, active := true) from cron.job where jobname in ($(sql_list "$W/active_jobs.txt"))"
OLD -At -c "select 'tokyo active now: '||count(*) filter (where active) from cron.job"
