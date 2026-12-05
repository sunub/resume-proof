#!/bin/bash
set -u
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT" || exit 1
BEFORE="$(git status --porcelain | sort)"
for name in "$@"; do
  "$ROOT/scripts/agy-worker.sh" "$name" &
  sleep 3
done
wait
AFTER="$(git status --porcelain | sort)"
[ "$BEFORE" = "$AFTER" ] || echo "WARNING: main working tree changed during the wave"
for name in "$@"; do
  "$ROOT/scripts/supervise.sh" "$name" &
done
wait
for name in "$@"; do
  python3 - "$ROOT/work/runs/$name" <<'PY'
import json, sys, os
d = sys.argv[1]
r = json.load(open(os.path.join(d, "result.json")))
v = json.load(open(os.path.join(d, "review.json")))
blockers = [i for i in v.get("issues", []) if i.get("severity") in ("blocker", "major")]
print(f"{r['name']}: passed={r['passed']} iterations={r['iterations']} reason={r['reason']} approve={v['approve']} blockers={len(blockers)} :: {v['summary'][:160]}")
PY
done
