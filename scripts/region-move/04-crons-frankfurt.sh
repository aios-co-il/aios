#!/usr/bin/env bash
# Recreates Tokyo's cron jobs in Frankfurt and turns on the ones that were active before 01-freeze-tokyo.sh.
# Run with "off" to recreate them all switched off.
set -euo pipefail
. "$(dirname "$0")/env.sh"

NEW -q -o /dev/null -c "select cron.unschedule(jobid) from cron.job"
OLD -At -c "select format('select cron.alter_job(cron.schedule(%L,%L,%L), active := false);', jobname, schedule, command) from cron.job" | NEW -q --single-transaction -o /dev/null

if [ "${1:-on}" = "on" ]; then
  NEW -q -o /dev/null -c "select cron.alter_job(jobid, active := true) from cron.job where jobname in ($(sql_list "$W/active_jobs.txt"))"
fi
NEW -At -c "select 'frankfurt jobs: '||count(*)||', active: '||count(*) filter (where active) from cron.job"
