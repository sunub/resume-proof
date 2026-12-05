## 코드 규칙

### 코드에 주석을 쓰지 않는다

주석은 코드가 바뀌어도 함께 갱신되지 않아 곧 사실과 어긋난다. 의도는 이름, 타입, 함수 분리로 드러낸다. 설명이 꼭 필요하면 커밋 메시지나 `docs/`에 쓴다.

예외는 도구가 읽는 지시문(`biome-ignore`, `@ts-expect-error`)뿐이며, 이유를 한 줄로 붙인다. 기존 주석은 해당 코드를 수정할 때 함께 지운다.

### 기능마다 폴더 하나

한 기능의 코드, 타입, 파라미터 스키마, 보조 함수는 그 기능의 폴더 안에 둔다. 기능을 지우려면 폴더 하나만 지우면 되는 상태를 유지한다.

여러 기능이 쓰는 코드는 기능 폴더에 두지 않고 아래 `shared`로 옮긴다. shared는 `shared/<역할>/` 폴더로 나눈다. 역할이 드러나지 않는 `utils` 같은 폴더를 만들지 않는다.

### 테스트 위치

- 한 기능 안에서 끝나는 단위 테스트는 그 기능 폴더 안에 `*.test.*`로 함께 둔다. 기능 폴더를 지우면 테스트도 같이 지워진다.
- 여러 기능을 가로지르는 인수 시나리오 테스트는 루트 `tests/`에 둔다. 루트 `tests/`는 기능 폴더가 아니므로 여러 기능을 조합해서 import해도 된다.
- 여러 기능이 쓰는 테스트 데이터(골든셋 등)는 루트에 둔다. 기능 폴더 안의 테스트는 자기 폴더와 `shared/`만 import한다.

### import 금지 규칙은 엄격하게 지킨다

기능 폴더가 import할 수 있는 대상은 세 가지뿐이다.

- 자기 폴더 안의 파일
- `shared/` 폴더
- 외부 패키지

다른 기능 폴더를 import하지 않는다. 그럴 필요가 생기면 필요한 코드를 `shared/`로 옮겨 쓰게 한다. 기능 사이를 직접 잇는 편이 짧아 보여도, 그렇게 쌓인 의존이 순환과 삭제 불가능한 코드를 만든다.

- `shared/`는 기능 폴더를 import하지 않는다. 의존 방향은 기능, 그다음 shared 한 방향이다.
- 옮길 때는 두 번째 사용처가 실제로 생긴 시점에 옮긴다. 쓸 일이 생길지 모르는 코드를 미리 shared에 넣지 않는다.
- shared에 추가한 코드는 순환이 생기지 않았는지 프로젝트 매니저를 고려하여 빌드 스크립트를 확인한다.

### 스킬 진입점은 `cli/`에 둔다

스킬이 호출하는 명령은 여러 기능을 조합하므로 기능 폴더에 둘 수 없다. 이런 조합 코드는 루트 `cli/`에 둔다. `cli/`는 기능 폴더가 아니므로 `src/` 아래 여러 기능을 import해도 된다. 대신 `cli/`는 입출력 해석(인자, 파일, JSON)과 조합만 하고 판단 로직을 갖지 않는다. `src/`는 `cli/`를 import하지 않는다.

기존 코드의 도구 간 직접 import는 이 규칙 이전에 만들어졌다. 건드리는 파일에서만 규칙에 맞게 고치고, 규칙 때문에 관련 없는 파일을 대규모로 바꾸지 않는다.

## 멀티 에이전트는 스크립트가 아니라 rex 스킬로 구동한다

멀티 에이전트 기능을 구현할 때 에이전트의 실행, 지시, 상태 감시, 반복, 피드백, 리뷰를 스크립트로 자동화하지 않는다. 감독관(Claude)이 `rex` 스킬로 직접 구동하고 판단한다. 스크립트에 판단을 넣으면 감독이 루프 밖으로 밀려나 실패를 반복하고, 종료 알림도 하네스에 전달되지 않는다.

스크립트는 판단이 필요 없고 매번 같아야 하는 결정론 검사(worktree 준비, 범위·제목·타입·테스트 검사, 이벤트 필터)로만 쓴다. 이런 스크립트는 에이전트를 실행하거나 반복을 돌리지 않고 결과만 출력한다. 절차와 금지 사항은 `docs/multi-agent-supervision.md`를 따른다.

## teaching_guidelines

- The user is constantly learning new systems and domains. Whenever introducing a core term that the user is likely unfamiliar with, briefly explain it in 1-2 sentences and move on.</rule>
- Use the prefix "💡" for these explanations. (e.g., 💡 [Term]: [1-2 sentences explanation])

## Working agreement

- A prompt that asks how, why, or which is better is a **discussion**. Explain the
  proposed solution first; change code only after explicit acceptance.
- Keep the diff inside the requested scope. No drive-by formatting, no unrelated
  refactoring.
- Investigate a failure's root cause before retrying it.
- **Explain core terms every time:** Whenever a response introduces a technical term or core concept the user may not know, briefly define it in 1–2 sentences before moving on. Do not assume the term is familiar because it appeared earlier in the conversation. Prefix the explanation with `💡` (for example, `💡 임베딩: 텍스트의 의미를 숫자 벡터로 표현한 것입니다.`).

## Verification

Do not assume any package manager or fixed command. Verify with the
commands native to this project's language and environment, run directly
(for example the language's own test runner, type checker, and compiler),
not through a package manager's wrapper unless the project already defines
that script.

- Run the tests. Add type check, lint, and build only if the project already has them.
- Use tools and scripts the project already has; don't add new tools without asking.
- Run verification after every change and fix failures before reporting done.
- State in the report which commands were run and their result.
