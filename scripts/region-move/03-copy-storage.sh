#!/usr/bin/env bash
# Copies to Frankfurt every storage file that is missing there or has a different size.
set -euo pipefail
. "$(dirname "$0")/env.sh"

OLD -At -c "copy (select bucket_id, name, coalesce(metadata->>'size','') from storage.objects order by 1, 2) to stdout with csv" > "$W/objects_tokyo.csv"
python3 "$(dirname "$0")/copy_storage.py" "$W/objects_tokyo.csv"
