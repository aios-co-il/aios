#!/usr/bin/env bash
# Points the Droplet's Production containers at Frankfurt: swaps the Tokyo ref and service key
# in their env files (backups kept as *.bak-tokyo), then recreates each container with the same
# image, volumes and restart policy. Prints variable names only, never values.
set -euo pipefail
D="$(cd "$(dirname "$0")" && pwd)"
. "$D/env.sh"

keys() { curl -s -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" "https://api.supabase.com/v1/projects/$1/api-keys?reveal=true"; }
pick() { python3 -c 'import sys,json;print(next(k["api_key"] for k in json.load(sys.stdin) if k["name"]==sys.argv[1]))' "$1"; }
OLD_SRK=$(keys "$OLD_REF" | pick service_role)
NEW_SRK=$(keys "$NEW_REF" | pick service_role)
OLD_ANON=$(keys "$OLD_REF" | pick anon)
NEW_ANON=$(keys "$NEW_REF" | pick anon)

for pair in "aios-render-worker-production:/root/aios-main/render-worker/.env.production" \
            "aios-claude-session-production:/root/aios-claude-session-prod/render-worker/.env.claude-session.production"; do
  name=${pair%%:*}; file=${pair#*:}
  [ -f "$file.bak-tokyo" ] || cp "$file" "$file.bak-tokyo"
  python3 - "$file" "$OLD_REF" "$NEW_REF" "$OLD_SRK" "$NEW_SRK" "$OLD_ANON" "$NEW_ANON" <<'PY'
import sys
path, *pairs = sys.argv[1:]
text = open(path).read()
changed = set()
for old, new in zip(pairs[::2], pairs[1::2]):
    for line in text.splitlines():
        if old in line:
            changed.add(line.split("=", 1)[0])
    text = text.replace(old, new)
open(path, "w").write(text)
print(path, "changed:", ", ".join(sorted(changed)) or "nothing")
PY

  image=$(docker inspect -f '{{.Config.Image}}' "$name")
  policy=$(docker inspect -f '{{.HostConfig.RestartPolicy.Name}}' "$name")
  docker rm -f "$name-tokyo" >/dev/null 2>&1 || true
  docker rename "$name" "$name-tokyo"
  docker run -d --name "$name" --restart "${policy:-unless-stopped}" --volumes-from "$name-tokyo" --env-file "$file" "$image" >/dev/null
  echo "$name recreated from $image (old container kept stopped as $name-tokyo)"
done
docker ps --format '{{.Names}} {{.Status}}'
