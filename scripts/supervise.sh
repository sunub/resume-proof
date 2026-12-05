#!/bin/bash
set -u
NAME="$1"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$ROOT/work/runs/$NAME"
RESULT="$OUT/result.json"
REVIEW="$OUT/review.json"

write_review() {
  python3 - "$REVIEW" "$1" "$2" <<'PY'
import json, sys
json.dump({"approve": sys.argv[2] == "true", "summary": sys.argv[3], "issues": []}, open(sys.argv[1], "w"), ensure_ascii=False, indent=2)
PY
}

if ! python3 -c "import json,sys;sys.exit(0 if json.load(open('$RESULT'))['passed'] else 1)" 2>/dev/null; then
  write_review false "worker did not pass verification; not reviewed"
  exit 0
fi

DIFF="$(git -C "$ROOT" diff "main...worker/$NAME" -- . ':!package-lock.json' | head -c 70000)"
{
  cat <<'HEAD'
You are the supervisor reviewing a worker's change against acceptance tests. Do not use any tools. Reply with ONLY one JSON object:
{"approve": boolean, "summary": string, "issues": [{"severity": "blocker"|"major"|"minor", "file": string, "problem": string}]}

Review checklist (approve only if there are no blocker or major issues):
1. Acceptance tests really exercise the specified behavior (not trivially true, not asserting only that a function exists). Test titles must be unchanged.
2. The implementation follows the task spec exactly (algorithms, rule names, types). Contract types under src/shared must not be changed beyond what the task allows.
3. AGENTS.md rules: no code comments, a feature folder imports only itself, src/shared and external packages, tests colocated for units.
4. No scope creep, no unrelated edits, no weakening of existing tests.
5. Edge cases the spec implies are handled (clamping, validation errors, empty inputs).
HEAD
  echo "## Task spec"
  cat "$ROOT/work/tasks/$NAME.md"
  echo "## Verification result (typecheck and npm test passed)"
  tail -n 12 "$(ls -1 "$OUT"/verify-*.txt | tail -1)"
  echo "## Diff (main...worker/$NAME)"
  echo "$DIFF"
} > "$OUT/review-prompt.md"

claude -p --model opus --output-format json < "$OUT/review-prompt.md" > "$OUT/review.raw" 2> "$OUT/review.err"
python3 - "$OUT/review.raw" "$REVIEW" <<'PY'
import json, re, sys
raw = json.load(open(sys.argv[1]))
text = raw.get("result", "")
match = re.search(r"\{.*\}", text, re.S)
if not match:
    out = {"approve": False, "summary": "supervisor reply was not JSON", "issues": [], "raw": text[:500]}
else:
    out = json.loads(match.group(0))
json.dump(out, open(sys.argv[2], "w"), ensure_ascii=False, indent=2)
PY
