#!/bin/bash
set -u
NAME="$1"
MAX_ITER="${2:-3}"
ITER_TIMEOUT="${3:-1500}"
AGY_MODEL="${AGY_MODEL:-claude-sonnet-5-5-medium}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
WT="$ROOT-wt/$NAME"
TASK="work/tasks/$NAME.md"
OUT="$ROOT/work/runs/$NAME"
mkdir -p "$OUT" "$ROOT-wt"
: > "$OUT/log.txt"
BLOCK=""
ITER=0

log() { echo "[$(date +%H:%M:%S)] $NAME: $*" | tee -a "$OUT/log.txt"; }

finish() {
  python3 - "$OUT/result.json" "$NAME" "$1" "$ITER" "$2" <<'PY'
import json, sys
path, name, passed, iterations, reason = sys.argv[1:6]
json.dump({"name": name, "passed": passed == "true", "iterations": int(iterations), "reason": reason, "branch": f"worker/{name}"}, open(path, "w"), ensure_ascii=False, indent=2)
PY
  if [ -n "$BLOCK" ]; then
    rex send -b "$BLOCK" "/exit" >/dev/null 2>&1
    sleep 1
    rex send-key -b "$BLOCK" enter >/dev/null 2>&1
    sleep 3
    rex block close "$BLOCK" >/dev/null 2>&1
  fi
  log "finished passed=$1 reason=$2"
  [ "$1" = "true" ]
  exit $?
}

status() {
  rex block call -b "$BLOCK" program_status 2>/dev/null | python3 -c '
import sys, json
try:
    r = json.load(sys.stdin)["records"]
    print((r[0]["state"] + " " + r[0].get("kind", "-") + " " + r[0]["updated_at"]) if r else "none - -")
except Exception:
    print("none - -")'
}

wait_turn() {
  local before="$1" deadline=$((SECONDS + ITER_TIMEOUT)) s k u
  while [ "$SECONDS" -lt "$deadline" ]; do
    read -r s k u <<<"$(status)"
    if [ "$u" != "$before" ] && [ "$s" != "working" ] && [ "$s" != "none" ]; then
      TURN_STATE="$s"
      TURN_KIND="$k"
      return 0
    fi
    sleep 3
  done
  TURN_STATE="timeout"
  TURN_KIND="-"
  return 1
}

send_prompt() {
  rex send -b "$BLOCK" "$1" >/dev/null
  sleep 1
  rex send-key -b "$BLOCK" enter >/dev/null
}

changed_files() {
  git -C "$WT" status --porcelain --untracked-files=all | sed -E 's/^.. //' | grep -vE '^FEEDBACK\.md$'
}

enforce_scope() {
  local f p ok
  SCOPE_VIOLATIONS=""
  while IFS= read -r f; do
    [ -z "$f" ] && continue
    ok=0
    for p in $ALLOW; do
      [[ "$f" == "$p"* ]] && ok=1
    done
    if [ "$ok" = 0 ]; then
      SCOPE_VIOLATIONS="$SCOPE_VIOLATIONS $f"
      if git -C "$WT" ls-files --error-unmatch -- "$f" >/dev/null 2>&1; then
        git -C "$WT" checkout -- "$f"
      else
        rm -rf "${WT:?}/$f"
      fi
    fi
  done < <(changed_files)
}

missing_titles() {
  local s title
  MISSING=""
  for s in $SCENARIOS; do
    while IFS= read -r title; do
      grep -qF "\"$title\"" "$WT/tests/scenarios/$s.test.ts" 2>/dev/null || MISSING="$MISSING|$title"
    done < <(git -C "$WT" show "HEAD:tests/scenarios/$s.test.ts" | grep -ohE 'test\("[^"]+"' | sed -E 's/^test\("//; s/"$//')
  done
}

remaining_todos() {
  local s
  TODOS=""
  for s in $SCENARIOS; do
    grep -q "todo" "$WT/tests/scenarios/$s.test.ts" 2>/dev/null && TODOS="$TODOS $s"
  done
}

verify() {
  enforce_scope
  missing_titles
  remaining_todos
  (cd "$WT" && npm run typecheck && npm test) > "$OUT/verify-$ITER.txt" 2>&1
  CHECK_EXIT=$?
  {
    echo "# Feedback for iteration $ITER"
    [ -n "$SCOPE_VIOLATIONS" ] && echo "- Out-of-scope edits were reverted: $SCOPE_VIOLATIONS. Only edit: $ALLOW"
    [ -n "$MISSING" ] && echo "- These acceptance test titles are missing or were renamed (restore EXACT titles): $MISSING"
    [ -n "$TODOS" ] && echo "- These scenario files still contain todo tests: $TODOS"
    [ "$CHECK_EXIT" != 0 ] && { echo "- npm run typecheck && npm test failed. Relevant output:"; grep -nE "✖|error TS|Error|expected|actual|SyntaxError|Cannot find" "$OUT/verify-$ITER.txt" | head -60; }
  } > "$WT/FEEDBACK.md"
  if [ "$CHECK_EXIT" = 0 ] && [ -z "$SCOPE_VIOLATIONS$MISSING$TODOS" ]; then
    return 0
  fi
  return 1
}

[ -f "$ROOT/$TASK" ] || { log "no task file $TASK"; finish false "no-task-file"; }
ALLOW="$(grep '^ALLOW:' "$ROOT/$TASK" | sed 's/^ALLOW: *//')"
SCENARIOS="$(grep '^SCENARIOS:' "$ROOT/$TASK" | sed 's/^SCENARIOS: *//')"

git -C "$ROOT" worktree remove --force "$WT" >/dev/null 2>&1
git -C "$ROOT" branch -D "worker/$NAME" >/dev/null 2>&1
git -C "$ROOT" worktree add -q "$WT" -b "worker/$NAME" || finish false "worktree-failed"
cp -Rc "$ROOT/node_modules" "$WT/node_modules" || finish false "node-modules-clone-failed"
log "worktree ready"

BLOCK="$(rex run --json --split=below --focus=false --label "agy-$NAME" -c "$WT" -- agy --model "$AGY_MODEL" | python3 -c 'import sys,json;print(json.load(sys.stdin)["block_ids"][0])')"
[ -n "$BLOCK" ] || finish false "rex-run-failed"
log "agy block $BLOCK"

for _ in $(seq 1 30); do
  sleep 2
  if rex capture -b "$BLOCK" --trim 2>/dev/null | grep -q "trust the contents"; then
    rex send-key -b "$BLOCK" enter >/dev/null
    log "trusted worktree folder"
    break
  fi
done
for _ in $(seq 1 30); do
  read -r s k u <<<"$(status)"
  [ "$s" = "idle" ] && break
  sleep 2
done
[ "$s" = "idle" ] || finish false "agy-not-ready"

PROMPT="Read AGENTS.md and $TASK in this repository, then complete the task exactly as specified. You may run npm run typecheck and npm test yourself to check your work. Only edit the allowed paths listed in the task. Keep going until typecheck and tests pass, then reply with one short line."
for ITER in $(seq 1 "$MAX_ITER"); do
  read -r s k before <<<"$(status)"
  log "iteration $ITER: sending prompt"
  send_prompt "$PROMPT"
  if ! wait_turn "$before"; then
    log "iteration $ITER: timeout"
    finish false "timeout"
  fi
  log "iteration $ITER: agy state=$TURN_STATE kind=$TURN_KIND"
  if [ "$TURN_STATE" = "blocked" ]; then
    rex capture -b "$BLOCK" --trim > "$OUT/blocked-screen.txt" 2>&1
    finish false "blocked:$TURN_KIND"
  fi
  if [ "$TURN_STATE" = "error" ]; then
    rex capture -b "$BLOCK" --trim > "$OUT/error-screen-$ITER.txt" 2>&1
    rex block call -b "$BLOCK" program_status > "$OUT/error-status-$ITER.json" 2>&1
    if grep -qiE "quota|rate limit|resets in" "$OUT/error-status-$ITER.json"; then
      finish false "agy-quota"
    fi
    log "iteration $ITER: agy reported error, evidence saved, verifying anyway"
  fi
  if verify; then
    git -C "$WT" add -A -- $ALLOW
    git -C "$WT" commit -q -F - <<MSG
feat($NAME): implement acceptance scenarios

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>
MSG
    log "iteration $ITER: verification passed, committed"
    finish true "ok"
  fi
  log "iteration $ITER: verification failed, sending feedback"
  PROMPT="Read FEEDBACK.md in the repository root and fix every listed problem. Only edit the allowed paths in $TASK. You may run npm run typecheck and npm test yourself. Keep going until they pass, then reply with one short line."
done
finish false "max-iterations"
