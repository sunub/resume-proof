# 멀티 에이전트 감독 절차

## 원칙

멀티 에이전트 기능은 스크립트로 구현하지 않고, 감독관(Claude)이 rex 스킬로 직접 구동한다.

- **감독관이 하는 일:** 에이전트 실행, 지시 전달, 상태 감시, 실패 원인 판단, 피드백 작성, 리뷰, 병합 결정. 모두 감독관의 대화 안에서 일어난다.
- **스크립트가 하는 일:** 판단이 필요 없고 매번 같아야 하는 결정론 검사뿐이다. 스크립트는 에이전트를 실행하거나 반복을 돌리지 않고, 결과를 JSON으로 감독관에게 돌려준다.

판단을 스크립트에 넣으면 감독이 루프 밖으로 밀려난다. 실제로 일어난 일:

- agy가 한도 오류를 3번 연속 냈는데 스크립트는 같은 지시를 3번 반복했다.
- 스크립트를 서브셸 `&`로 띄워 하네스가 추적하지 않았고, 끝나도 알림이 오지 않았다.

## 역할과 도구

| 일 | 담당 | 수단 |
|---|---|---|
| worktree 생성, `node_modules` 복제 | 도구 | `node scripts/worktree-prepare.ts <name>` |
| 에이전트 실행 | 감독관 | `rex run --json --split=below --focus=false --label agy-<name> -c <worktree> -- agy --model <model>` |
| 지시, 피드백 전달 | 감독관 | `rex send -b <block> '<text>'` 다음 `rex send-key -b <block> enter` |
| 완료, 차단, 오류 감시 | 감독관 | Monitor로 `rex events -s "$REX_BLOCK" --json \| node scripts/watch-agent-status.ts <block...>` |
| 범위, 제목, 타입, 테스트 검사 | 도구 | `node scripts/worker-check.ts <name>` |
| 실패 원인 판단, 피드백 작성 | 감독관 | 검사 JSON과 로그를 읽고 판단 |
| 리뷰, 병합 | 감독관 | 브랜치 diff를 직접 읽고 `git merge --no-ff` |

도구 두 개는 `work/tasks/<name>.md`의 `ALLOW:`(수정 허용 경로)와 `SCENARIOS:`(담당 시나리오 파일)를 읽는다.

## 절차

1. 작업 명세 `work/tasks/<name>.md`를 쓴다. `ALLOW:`, `SCENARIOS:` 두 줄이 필요하다.
2. `worktree-prepare.ts`로 worktree를 만든다. 이미 있으면 거부하므로 이전 결과가 지워지지 않는다.
3. `rex run`으로 agy를 띄운다. 출력 JSON의 `block_ids[0]`가 블록 ID다. 첫 화면에 `trust the contents`가 보이면 `rex send-key -b <block> enter`로 폴더 신뢰를 승인한다.
4. `rex block call -b <block> program_status`가 `idle`이 될 때까지 기다린 뒤 지시를 보낸다.
5. Monitor로 `watch-agent-status.ts`를 걸어 둔다. `done`, `blocked`, `error`가 오면 깨어난다. 한 번에 최대 30분이므로 만료되면 다시 건다.
6. `done`이 오면 `worker-check.ts`를 실행한다. 에이전트의 자기 보고는 믿지 않고, 이 결과로 판단한다.
7. `ok`가 아니면 JSON의 `scopeReverted`, `missingTitles`, `todoScenarios`, `failureExcerpt`를 근거로 피드백을 쓰고 4번으로 돌아간다.
8. `ok`이면 워커 브랜치에 커밋하고 diff를 직접 읽어 리뷰한다. 요구사항 충족, 계약 타입 불변, `AGENTS.md` 준수를 본다.
9. 병합하고 worktree를 지운다. 에이전트는 `/exit` 후 `rex block close`로 닫는다.

## 금지

- 에이전트 실행, 반복, 감시를 스크립트에 넣지 않는다. 서브셸 `&`로 띄우지 않는다.
- `blocked`를 자동 승인하지 않는다. 화면을 읽고 감독관이 정한다.
- `error` 중 한도(`quota`) 오류는 재시도하지 않고 중단해서 보고한다. `rex block call -b <block> program_status`의 `msg`에서 확인한다.
- 에이전트의 `DONE` 보고나 요약을 검증 결과로 쓰지 않는다. agy는 환경이 달라서 틀린 숫자를 보고한 적이 있다.
- `node_modules`를 심볼릭 링크로 걸지 않는다. agy 환경에서 해석되지 않는다. 복제본(`cp -Rc`)을 쓴다.

## 알려진 한계

- 감독관의 모델은 세션 모델이다. 별도 모델(예: Opus)로 감독하려면 세션 모델을 바꿔야 한다.
- 감독관의 도구 호출은 순차라서 워커 여러 개를 동시에 살필 때 이벤트를 하나씩 처리한다.
- 워커마다 판단이 대화에 쌓여 토큰이 늘고, 같은 wave도 판단에 따라 달라질 수 있다.
- agy의 한도는 계정 단위일 수 있다. 모델을 바꿔도 같은 한도에 걸리는지는 확인하지 않았다.
- `blocked` 이벤트는 agy에서 아직 관찰하지 못했다. 이 모드(auto)에서는 질문 없이 실행되었다.

## 단일 Claude Code 워커로 구동할 때 (실제로 겪은 것)

한도나 토큰 때문에 워커를 하나로 줄이면 agy 대신 `claude`를 rex로 띄운다.

- 실행: `rex run --json --split=below --focus=false --label claude-<name> -c <worktree> -- claude --model claude-sonnet-5-5 --permission-mode acceptEdits --allowedTools "Bash(npm run typecheck)" "Bash(npm test)" "Bash(node:*)" "Bash(git status:*)" "Bash(git diff:*)" "Bash(ls:*)"`
- 첫 화면의 폴더 신뢰 질문은 기본 선택이 `No, exit`이다. `rex send-key down` 다음 `enter`로 승인한다.
- Claude Code는 rex에 `program_status`를 직접 보고한다(`working`, `done`, `blocked`와 `msg`).
- 작업 명세는 worktree를 만들기 전에 커밋한다. 아니면 worktree 안에 사본이 없어서 워커가 worktree 밖 파일 읽기 승인을 요청한다.
- 워커에게 "파이프, 리다이렉트, 세미콜론, `&&`, 중괄호 확장 없이 `npm run typecheck`와 `npm test`만 실행하라"고 처음부터 지시한다. 붙이면 아무도 답할 수 없는 승인 요청으로 막힌다.
- `blocked`가 오면 감독관이 승인하지 않는다(자동 모드 분류기가 거부한다). Esc로 취소하고 원인을 고쳐 다시 지시한다.
- 사용자 설정의 훅이 워커의 셸 명령을 다른 명령으로 감싸면(예: `caveman shrink -- <명령>`) 허용 목록을 벗어나 계속 `blocked`가 난다. 워커는 `--setting-sources project,local`로 띄워 사용자 설정(훅, 플러그인)을 읽지 않게 한다. 워커가 MCP 도구(`caveman_retrieve` 등) 승인을 요청하는 것도 같은 원인이다.
- `.claude/` 아래는 Claude Code가 편집 모드에서도 보호하는 경로라 워커가 쓸 수 없다. 이 경로의 수정은 명세에서 빼고 감독관이 직접 한다.
