#!/usr/bin/env bash
# Stops every active cron job on Tokyo and records which ones were active.
# Undo: bash scripts/region-move/undo-freeze-tokyo.sh
set -euo pipefail
. "$(dirname "$0")/env.sh"
if [ ! -s "$W/active_jobs.txt" ]; then
  OLD -At -c "select jobname from cron.job where active order by 1" > "$W/active_jobs.txt"
fi
echo "active jobs recorded: $(wc -l < "$W/active_jobs.txt")"
OLD -q -o /dev/null -c "select cron.alter_job(jobid, active := false) from cron.job where active"
OLD -At -c "select 'tokyo active now: '||count(*) filter (where active) from cron.job"
