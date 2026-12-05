#!/bin/bash
# usage: agy-debate.sh DEBATE_DIR MAX_ROUNDS
# 두 agy 에이전트(PRO/CON)가 DEBATE_DIR/00-brief.md 를 놓고 교대로 발언. 답변은 debate.md 에 append.
# 종료: 한쪽이 CONVINCED 이거나 MAX_ROUNDS 도달. 각 턴은 rex pane 에서 실행(--wait).
set -u
D="$1"; MAX="${2:-3}"; J="$D/.jobs"; mkdir -p "$J"; cd "$(dirname "$0")/.." || exit 1
turn() { # role round
  local role="$1" n="$2" other; [ "$role" = PRO ] && other=CON || other=PRO
  local intro
  if [ "$role" = PRO ]; then intro="너는 PRO다. 브리프의 질문에 대해 가장 근거가 탄탄한 방법을 주장하고, 상대(CON)의 앞선 반박이 있으면 답하라."
  else intro="너는 CON이다. PRO의 직전 주장을 근거와 함께 검증·반박하고, 과장된 수치나 현업에서 통하지 않는 가정을 짚고, 더 나은 대안을 제시하라."; fi
  local p="$intro 먼저 $D/00-brief.md 를 읽고, 있으면 $D/debate.md 도 읽어라. 이번은 Round $n 의 $role 차례다. 답변 본문만 출력하라."
  rm -f "$J/$role$n".{out,err,exit}
  rex run --json --split=below --focus=false --label "agy-$role" -c "$PWD" --wait -- \
    sh -c "agy --output-format=json --print-timeout=480s --print=\"\$0\" > $J/$role$n.out 2> $J/$role$n.err; echo \$? > $J/$role$n.exit" "$p" > /dev/null 2>&1
  python3 - "$J/$role$n.out" "$D/debate.md" "$role" "$n" <<'PY'
import json,sys
out,deb,role,n=sys.argv[1:5]
try: r=json.load(open(out)); txt=r.get("response","").strip() if r.get("status")=="SUCCESS" else "(실패: %s)"%r.get("status")
except Exception as e: txt="(출력 파싱 실패: %s)"%e
open(deb,"a").write(f"\n## Round {n} — {role}\n\n{txt}\n")
PY
  grep -E "^STATUS:" "$D/debate.md" | tail -1
}
: > "$D/loop.log"
for r in $(seq 1 "$MAX"); do
  s=$(turn PRO "$r"); echo "r$r PRO: $s" >> "$D/loop.log"; case "$s" in *CONVINCED*) echo "CONVINCED PRO r$r" >> "$D/loop.log"; break;; esac
  s=$(turn CON "$r"); echo "r$r CON: $s" >> "$D/loop.log"; case "$s" in *CONVINCED*) echo "CONVINCED CON r$r" >> "$D/loop.log"; break;; esac
done
echo FINISHED >> "$D/loop.log"
