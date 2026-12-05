# career-ops 심층 분석 06: 멀티 하네스 패키징, 플러그인, 온보딩, 테스트/평가, i18n 및 릴리스

> 목적: `career-ops`를 모델로 삼아 **이력서 스킬(resume skill)**과 **포트폴리오 스킬(portfolio skill)**을 설계·배포하기 위해, 다중 AI 코딩 에이전트(하네스) 패키징, 내부 플러그인 엔진, 온보딩/진단, 테스트·LLM 평가, 다국어 모드, 릴리스 파이프라인의 **구현 메커니즘·데이터 흐름·불변식(invariants)·재사용 패턴·함정(pitfalls)**을 정리한다.

---

## 1. 멀티 하네스 패키징 및 배포 아키텍처

`career-ops`는 10개 이상의 AI 코딩 CLI/IDE(Claude Code, Codex, Cursor, OpenCode, Antigravity CLI, Gemini CLI, Qwen Code, Kimi, Grok, Pi, Oh My Pi, GitHub Copilot CLI)를 단일 코드베이스로 지원한다. 핵심 전략은 **단일 진실 공급원(SSOT) + 얇은 하네스 어댑터(thin adapter) + 경로 이중 분리(`PROJECT_ROOT` vs `DATA_ROOT`)**다.

### 1.1 단일 진입점(SSOT)과 심볼릭 링크 팬아웃

- **컨텍스트 계약 SSOT**: 루트 `career-ops/AGENTS.md` (40,000자 미만 예산 유지).
  - 각 CLI 전용 루트 파일은 `@AGENTS.md` 한 줄 임포트 래퍼만 둔다: `career-ops/CLAUDE.md`, `career-ops/CODEX.md`, `career-ops/OPENCODE.md`, `career-ops/KIMI.md`, `career-ops/.omp/AGENTS.md`(`@../AGENTS.md`).
  - **함정 방지(`career-ops/GEMINI.md`)**: Antigravity CLI가 `AGENTS.md`와 `GEMINI.md`를 둘 다 읽을 때 지침이 이중 로드되지 않도록 `GEMINI.md`는 의도적 no-op 안내문으로 유지한다.
- **스킬 라우터 SSOT**: `career-ops/.agents/skills/career-ops/SKILL.md`가 유일한 원본이다.
  - 6개 하네스 경로는 모두 원본을 가리키는 **상대 심볼릭 링크**(`../../../.agents/skills/career-ops/SKILL.md`)다:
    - `.claude/skills/career-ops/SKILL.md`
    - `.opencode/skills/career-ops/SKILL.md`
    - `.qwen/skills/career-ops/SKILL.md`
    - `.antigravitycli/skills/career-ops/SKILL.md`
    - `.grok/skills/career-ops/SKILL.md`
    - `.kimi/skills/career-ops/SKILL.md`
  - OpenCode는 슬래시 커맨드 등록을 위해 `career-ops/.opencode/commands/career-ops.md` 등 3개 커맨드 파일을 추가해 `skill({ name: "career-ops" })`로 라우팅한다.
  - Cursor/Pi/OMP는 `.agents/skills/career-ops/`를 자동 발견한다.

### 1.2 두 갈래 배포 모델: Full Repo vs Thin Directory Plugin

| 배포 경로 | 위치 / 매니페스트 | 포함 내용 | 설치/실행 메커니즘 |
|---|---|---|---|
| **직접 클론 / npm 스캐폴더** | `scaffolder/` (`@santifer/career-ops`) | 전체 저장소 + `npm install` | `npx @santifer/career-ops init` → 릴리스 태그 클론 + 의존성 설치 + 심볼릭 링크 실체화 |
| **자체 마켓플레이스(Full Plugin)** | `.claude-plugin/{plugin,marketplace}.json`, `.codex-plugin/plugin.json`, `.github/plugin/plugin.json` | 전체 저장소(`skills: "./.agents/skills/"`) + `hooks/hooks.json` | Claude Code가 `~/.claude/plugins/cache/`로 복사 → `SessionStart` 훅이 런타임 의존성 설치 |
| **Gemini CLI Extension** | `gemini-extension.json` + `gemini-extension/CONTEXT.md` | 컨텍스트 지침 전용 | 업데이트마다 확장 디렉터리가 덮어쓰이므로 유저 데이터 저장 금지, 외부 `PROJECT_ROOT` 탐색 |
| **공식 디렉터리 제출용 Thin Plugin** | `claude-directory/`, `cursor-directory/`(`.cursor-plugin/marketplace.json`이 포인팅), `openai-directory/`, `antigravity-directory/` | `SKILL.md` + `README.md` + `LICENSE` + 아이콘 PNG + 매니페스트만 포함 (훅/스크립트/심볼릭 링크 0개) | 라우터 전용. 기존 로컬 설치 탐색 후 없으면 설치 문서(`https://career-ops.org/docs`) 안내 후 중단 |

#### 왜 공식 디렉터리용 Thin Plugin을 따로 두는가? (핵심 함정)
`career-ops/tests/claude-directory-plugin.test.mjs` 및 `tests/{cursor,openai,antigravity}-directory-plugin.test.mjs`가 문서화한 실제 심사 거절 사유들:
1. **파일 수·크기·훅 제한**: Claude Plugin Directory는 파일 512개 초과, 단일 파일 256 KiB 초과, 심볼릭 링크, `hooks/`(특히 `npm install` 실행 훅)를 수동 심사 보류 또는 거절 대상으로 본다.
2. **`RUNTIME_FETCH_EXEC` 정책 거절**: `1.40.0` 심사에서 `SKILL.md`의 standalone 설치 분기에 `npx @santifer/career-ops@... init`이 적혀 있어 `RUNTIME_FETCH_EXEC`로 거절당했다. 심지어 **설명문(prose) 속 `npx`, `bunx`, `curl | sh`, `irm | iex` 언급까지 정적 스캔에 걸린다**.
3. **해결 구조 (`splitInstallBranch` 패턴)**:
   - 4개 `*-directory/skills/career-ops/SKILL.md`는 `### Skill installed without career-ops` 섹션만 "직접 설치하지 말고 `https://career-ops.org/docs`를 안내하고 멈춰라"로 치환하고, **나머지 전체 본문은 `.agents/skills/career-ops/SKILL.md`와 바이트 단위로 동일**함을 CI 테스트(`tests/helpers/directory-install-branch.mjs`)로 강제한다.
   - `cursor-directory`: 루트 `.cursor-plugin/marketplace.json`만 두고 루트 `plugin.json`은 금지한다(있으면 Cursor가 리포 전체를 플러그인으로 읽음).
   - `openai-directory`: `extensions["com.openai"].requires_local_executor: true` 지정 및 WCAG 2.x 브랜드 컬러 대비 검증.
   - `antigravity-directory`: `$schema: https://antigravity.google/schemas/v1/plugin.json`, `suggestedPrompts`, 8-bit RGBA PNG 투명 여백 디코딩 검증.

### 1.3 `PROJECT_ROOT` vs `DATA_ROOT` 분리와 `SessionStart` 훅

플러그인 캐시(`~/.claude/plugins/cache/`, `marketplaces/`, `synced/`)는 업데이트 시 통째로 교체된다.

1. **경로 해석 (`career-ops/path-resolver.mjs`, `.agents/skills/career-ops/SKILL.md`)**:
   - `PROJECT_ROOT` (System Layer: `modes/`, 스크립트, `templates/`): 로드된 `SKILL.md` 위치에서 위로 올라가 `AGENTS.md`와 `modes/`가 동시에 존재하는 첫 디렉터리.
   - `DATA_ROOT` (User Layer: `cv.md`, `config/profile.yml`, `data/`, `reports/`, `output/`, `plugins.local/`, `plugins.lock`): 우선순위 `CAREER_OPS_ROOT` / `CAREER_OPS_DATA_DIR` → `PROJECT_ROOT/.career-ops-data` 마커 파일 → 플러그인 복사본이면 `~/career-ops-data` → 일반 클론이면 `PROJECT_ROOT`.
   - **불변식**: `isPluginInstallCopy(root)`가 참이면 `CAREER_OPS_UNSAFE_DATA_ROOT` 에러를 던져 유저 파일이 플러그인 캐시 안에 생성되는 것을 원천 차단한다(심볼릭 링크 경유 포함 `realpathSync` 판정).
2. **`hooks/hooks.json` → `scripts/claude-plugin-session-start.mjs` 메커니즘**:
   - **문제**: Claude Code는 `package-lock.json`이 커밋된 플러그인만 의존성을 자동 설치하는데 이 리포는 lockfile을 git에서 제외한다. 또 Node ESM `import`는 `NODE_PATH`를 무시한다.
   - **해결 흐름**:
     1. `isPluginInstallCopy(pluginRoot)`가 거짓(로컬 체크아웃)이면 즉시 조용히 종료(무출력, exit 0).
     2. `${CLAUDE_PLUGIN_DATA}`(업데이트 간 영속 디렉터리)에 `deps.lock` 디렉터리 락(`acquireDirLock`, 대기 240s)을 획득해 동시 세션 시작 경쟁을 직렬화한다.
     3. 플러그인 `package.json`에서 `dependencies`만 추출한 합성 매니페스트를 `${CLAUDE_PLUGIN_DATA}/package.json`에 쓰고(라이프사이클 스크립트 실행 방지), `career-ops-deps.json` 스탬프와 비교해 변경 시 `npm install --omit=dev --ignore-scripts --no-audit --no-fund`(타임아웃 180s < 훅 타임아웃 300s)를 실행한다. Playwright 브라우저 다운로드는 `--ignore-scripts`로 건너뛰어 세션 시작 지연을 막는다.
     4. `${CLAUDE_PLUGIN_DATA}/node_modules`를 `${CLAUDE_PLUGIN_ROOT}/node_modules`로 심볼릭 링크(Windows 관리자 권한 불필요한 `'junction'` 타입 사용).
     5. `ensureDataRoot()`로 `DATA_ROOT` 생성 후 변경 사항이 있을 때만 stdout 출력(훅 stdout은 세션 컨텍스트에 주입됨). 실패해도 **항상 `exit 0`**으로 세션 차단을 방지한다.

### 1.4 npm 스캐폴더 (`career-ops/scaffolder/`)

- `scaffolder/package.json`: 제로 의존성(`dependencies: {}`), `bin/cli.mjs`만 배포하는 독립 npm 패키지(`@santifer/career-ops`).
- **4가지 핵심 메커니즘**:
  1. **릴리스 태그 격리 (`scaffolder/bin/release-tag.mjs`)**: 모노레포에 `career-ops-vX.Y.Z`와 `web-vX.Y.Z` 태그가 공존한다. GitHub `/releases/latest`가 `web-v*`를 가리킬 수 있으므로 `RELEASE_TAG_RE = /^career-ops-v\d+\.\d+\.\d+$/`로 필터링하고, 미일치/레이트리밋 시 `main`으로 폴백하되 명시적 경고를 출력한다.
  2. **Windows `npm.cmd` CVE-2024-27980 우회 (`scaffolder/bin/npm-command.mjs`)**: 최신 Node는 `execFileSync("npm.cmd")`를 `EINVAL`로 거부하고 `shell: true`는 DEP0190/인젝션 위험이 있다. Windows에서는 `env.npm_execpath`가 `npm-cli.js`인지 검증(`pnpm dlx`/`bunx` 오인 방지)해 `process.execPath`로 직접 실행하고, 없을 때만 엄격한 `SAFE_ARG` 정규식 검증 후 `cmd.exe /d /s /c`로 폴백한다.
  3. **비심볼릭 링크 환경 복구 (`scaffolder/bin/skill-entrypoints.mjs`)**: Windows 등 심볼릭 링크 미지원 환경에서는 git이 심볼릭 링크를 포인터 문자열(`../../../.agents/skills/career-ops/SKILL.md`)이 담긴 일반 텍스트 파일로 체크아웃한다. `ensureSkillEntrypoints` / `materializeSkillEntrypoints`가 해당 스텁 파일을 탐지해 원본 `SKILL.md` 내용으로 덮어쓰며, 구버전 릴리스 이후 추가된 CLI 진입점도 보충 생성한다.
  4. **의도적 비생성 원칙 (`scaffolder/bin/cli.mjs`)**: `cv.md`, `config/profile.yml`, `portals.yml`을 **절대 미리 복사하지 않는다**. 이 파일들의 부재 자체가 첫 실행 대화형 온보딩 트리거이기 때문이다.

---

## 2. 내부 플러그인 시스템 (`plugins/`, `plugins.mjs`, `plugins-registry/`)

> 주의: `.claude-plugin/`(호스트 CLI용 패키징)과 `plugins/`(career-ops 자체 확장)는 완전히 별개다. 이름 충돌을 피하기 위해 내부 플러그인 매니페스트는 `plugin.json`이 아니라 `manifest.json`을 쓴다.

### 2.1 설계 불변식 및 아키텍처

핵심 파일: `plugins/_types.js`, `plugins/_engine.mjs`, `plugins/_lock.mjs`, `plugins/_net.mjs`, `plugins/_registry.mjs`, `plugins.mjs`, `plugin-install.mjs`, `plugin-audit.mjs`, `validate-plugin-registry.mjs`.

1. **Opt-in & Opt-out 시 바이트 동일성**: `plugins/_engine.mjs`는 모듈 로드 시 부수효과가 0이다(`dotenv`, `js-yaml` 모두 지연 로드). `DATA_ROOT/config/plugins.yml`이 없으면 `mergeProviderPlugins`가 즉시 리턴하여 코어 스캐너(`scan.mjs`)와 바이트 단위로 동일하게 동작한다. 단, split checkout에서 코드 루트에 옛 `config/plugins.yml`/`.env`/`plugins.local`이 남아 있으면 `warnConfigLeftInCodeRoot`가 경고한다.
2. **폐쇄형 훅 분류(Human-in-the-Loop 강제)**:
   - 허용 훅은 `['provider', 'ingest', 'search', 'notify', 'export']` 5종뿐이며 `manifest.json`의 `humanInTheLoop: true`가 필수다(`apply`/`submit` 훅은 로더가 거부).
   - **Canonical Writer 불변식**: 생산자 훅(`provider`/`ingest`/`search`)은 `Job[]`만 반환하고, 실제 `data/pipeline.md`·`scan-history.tsv` 기록은 코어(`plugins.mjs`의 `admitPluginJobs` → `scan.mjs`의 `appendToPipeline`)만 수행한다. `export` 훅에는 동결된(`Object.freeze`) 읽기 전용 트래커 스냅샷만 전달한다.
   - `provider` 플러그인은 `detect: () => null`로 강제되어 `portals.yml`에 명시된 `provider: <id>` 항목에서만 실행되며, 비활성/키 누락 시에도 `inactiveProviderStub`을 등록해 명확한 진단 에러를 제공한다.
3. **이중 루트 우선순위 & Successor 모델 (`discoverPlugins`, `resolveSuccessorIds`)**:
   - 기본 탐색 순서는 `[plugins/ (bundled), DATA_ROOT/plugins.local/ (local)]`이며 먼저 발견된 id가 승리(로컬 플러그인이 번들 플러그인을 무단 섀도잉 불가).
   - 유일한 예외: `plugins-registry/<id>.json`(1 플러그인 = 1 파일로 PR 머지 충돌 제거)에 메인테이너가 `supersedesBundled: true`와 40-hex `sha`를 고정 머지했고, 사용자가 그 **정확한 SHA**로 `plugins.local/<id>`에 설치한 경우에만 번들을 대체한다.
4. **Capability `ctx` & SSRF 방어 (`buildCtx`, `plugins/_net.mjs`)**:
   - `ctx.env`: 선언된 `requiredEnv ∪ optionalEnv`만 담은 frozen 객체. `RESERVED_ENV`(코어 LLM 키, `PATH`, `NODE_OPTIONS`, `LD_PRELOAD`, `AWS_*`) 선언 금지. `ctx.log`는 6자 이상 시크릿 값을 `«redacted»`로 마스킹.
   - `ctx.fetch`: `requiredEnv`가 있으면 `allowedHosts` 필수. HTTPS 강제(단 `allowsLocalhost: true` 명시 시 Ollama 등 루프백 HTTP 예외), `redirect: 'manual'`로 매 홉마다 호스트 allowlist와 DNS SSRF(`resolveAndValidate`, `providers/_ip-guard.mjs` 공유, 5s DNS 타임아웃)를 재검증하고 호스트 변경 시 `Authorization`/`Cookie` 헤더 제거, 응답 바디 10 MiB 스트림 상한(`capResponseBody`, 에러 바디 256 KiB).
   - 정직한 위협 모델 문서화(`plugins/README.md`): 순수 ESM이라 VM 격리가 아니므로 `ctx`는 실수 방지용 편의 계층이며 실제 보안 경계는 코드 리뷰 + SHA 피닝 + 정적 감사다.

### 2.2 공급망 보안: `plugins.lock`, 정적 렉서 감사, Pull-only 동반 스킬

- **OWASP-MCP04 러그풀 방어 (`plugins/_lock.mjs`, `lockGate`)**:
  - `DATA_ROOT/plugins.lock`에 플러그인 디렉터리 **전체 파일 트리**의 재귀 SHA-256(`hashPluginTree`, 심볼릭 링크 거부, `Object.create(null)`로 `__proto__` 오염 방지)과 동의한 권한 표면(`consentSurface`: `requiredEnv`, `allowedHosts`, `allowsLocalhost`, `hooks`)을 기록한다.
  - 로드 전 `diffPlugin` 판정: 버전 변동 없는 파일 변조(`drift-nobump`, 로컬 플러그인) 또는 권한 확장(`surface-widened`) 시 로드 거부 후 `node plugins.mjs trust <id>` / `enable <id>` 재동의 요구.
  - 손상된 `plugins.lock`은 빈 락으로 취급하지 않고 로드를 거부(`readLockForUpdate`), 레거시 코드 루트 락 마이그레이션(`migrateLegacyLock`)은 `mkdtempSync` + `linkSync`(no-replace 하드링크)로 원자적 발행한다.
- **토큰 기반 정적 감사 (`plugin-audit.mjs`, `plugin-install.mjs`)**:
  - `plugins.mjs add`와 CI(`validate-plugin-registry.mjs`)가 `git -c protocol.ext.allow=never -c protocol.file.allow=never`로 **정확한 40-hex SHA**만 클론(`.git` 즉시 삭제)한 뒤 `lib/js-lexer.mjs`로 JS 토큰 스트림을 스캔한다(정규식이 아닌 토큰화 + 로컬 스코프 섀도잉 추적).
  - `child_process`, `playwright`, `vm`, `node:http/net/dns`, 전역 `fetch()`, `eval`/`new Function`, `process.getBuiltinModule`/`binding` 및 상업화 방화벽 단어(`paywall`, `pricing` 등)를 탐지한다.
  - **파일 위치 트릭**: `plugin-audit.mjs`와 `plugin-install.mjs`는 `child_process`나 금지 API 리터럴을 참조해야 하므로 `plugins/` 밖 리포 루트에 두어 `plugins/` 대상 금지어 스캔을 회피한다.
- **동반 스킬 (`skill.md`) 데이터-브레인 방화벽**:
  - 플러그인의 `skill.md`는 절대 `AGENTS.md`나 `modes/`에 자동 주입되지 않고 `node plugins.mjs skill <id>`로 온디맨드 조회한다. 출력 시 `SKILL_RED_FLAGS`(프롬프트 인젝션 문구, `modes/_shared`, `AGENTS.md`, `humanInTheLoop: false`)를 검사해 경고한다.
  - `plugins/_template/skill.md.template`은 확장자를 `.template`으로 숨겨 외부 스킬 카탈로그 인덱서가 템플릿을 실제 스킬로 오인하지 않게 하고, `plugins.mjs new <name>` 스캐폴딩 시 `skill.md`로 리네임한다.

---

## 3. 온보딩과 자가 진단 (`modes/_onboarding.md`, `onboard-write.mjs`, `doctor.mjs`)

### 3.1 대화형 온보딩 데이터 흐름

```
세션 시작 → 에이전트가 `node doctor.mjs --json` 실행 (읽기 전용)
  ├─ dataRootError 존재 → 즉시 중단, 수정 안내 (환경변수는 재시작 필요, .career-ops-data는 편집만으로 반영)
  ├─ onboardingNeeded: false → 본 작업 진행
  └─ onboardingNeeded: true → `modes/_onboarding.md` 로드
       1. `node doctor.mjs --json --init-templates` (부재한 _profile/_custom/_brief/voice-dna 템플릿만 COPYFILE_EXCL로 복사)
       2. Step 1: CV 수집(붙여넣기 / LinkedIn / 대화 작성) → `cv.md`
       3. Step 2-3: 프로필 + 포털 필터 질문 → JSON 생성 → `node onboard-write.mjs --answers -` (stdin 파이프)
       4. Step 4: `data/applications.md` 트래커 초기화
       5. Step 5: 정성 컨텍스트(superpower, deal-breakers, proof points) 수집 → `_profile.md`/`article-digest.md`
       6. Step 6: `node remember-cli.mjs <cli>` (`CAREER_OPS_CLI` 기록) → `node doctor.mjs` 최종 검증
```

### 3.2 `onboard-write.mjs`: 주석 보존형 라인 단위 템플릿 패치

- **왜 `yaml.dump()`를 쓰지 않는가?**: `templates/portals.example.yml`은 약 160 KB이며 180+개 기업 목록과 상세 주석이 들어 있다. 에이전트가 이를 통째로 읽거나 `yaml.dump`로 재직렬화하면 토큰이 폭증하고 모든 주석이 소실된다.
- **구현 메커니즘**:
  - `buildProfile()` / `buildPortals()`가 원본 템플릿을 줄 배열(`split('\n')`)로 읽고 `sectionBounds` / `keyLine` / `setScalar` / `replaceItems`로 응답된 필드 줄만 외과적으로 치환한다(인라인 `#` 주석까지 보존).
  - 미응답 연락처 필드는 빈 문자열로 비워 예시 인물 데이터가 CV에 유출되는 것을 막는다.
  - **의미적 교차 검증 (`normalizeAnswers`)**:
    - `NOT_A_PLACE = /^(remote|hybrid|anywhere|on-?site)$/i`: 위치 allowlist에 `"Remote"`를 넣으면 전 세계 공고가 통과하는 버그를 원천 차단.
    - `compileKeyword(foldTitle(n))`: 스캐너와 **동일한 키워드 컴파일러**로 `positive`와 `negative` 충돌을 검사하고, 템플릿 기본 `negative` 중 사용자 `positive`와 충돌하는 항목을 자동 제거.
  - 기본 정책은 기존 파일 보존(idempotent), 빈 YAML/재설정 시에만 `--force --only profile|portals` 사용, 원자적 쓰기(`writeFileAtomic`).

### 3.3 `doctor.mjs`: 다목적 진단 엔진

2,355줄 규모의 통합 진단기로 **4가지 실행 모드**를 제공한다:
- `node doctor.mjs` (사람용 체크리스트, 오프라인·빠름)
- `node doctor.mjs --json` (에이전트 온보딩 상태 머신용 읽기 전용 JSON; `--init-templates` 결합 시에만 템플릿 복사)
- `node doctor.mjs --strict` (네트워크 사용, `portals.yml` 엔트리 라이브 프로브)
- `node doctor.mjs --check-data [--json]` (`verify-pipeline`, `fix-report-links --dry-run`, `check-jd-archive`를 조합한 데이터 루트 무결성 일괄 검사)

**재사용 가치가 높은 설계 디테일**:
1. **동적 임포트로 의존성 부재 자가 진단**: `js-yaml`, `dotenv` 등 npm 패키지를 정적 `import`하지 않고 `await Promise.all([import(...)])`로 동적 로드한다. ZIP 다운로드 등 `node_modules` 없는 상태에서도 `ERR_MODULE_NOT_FOUND` 스택트레이스 대신 "어떤 패키지가 빠졌고 `npm install`을 실행하라"는 명확한 안내를 출력한다.
2. **구독 vs API 과금 혼선 경고 (`checkBillingSource`)**: `ANTHROPIC_API_KEY` / `CLAUDE_CODE_USE_BEDROCK` 등이 설정되어 Claude Pro/Max 구독 대신 종량제 과금이 발생할 때 경고(커뮤니티 최다 문의 원인).
3. **크로스-CLI MCP 설정 파싱**: Claude, Cursor, OpenCode, Antigravity, OMP 각각의 설정 파일 계층을 읽어 Playwright MCP 활성화 여부를 판정.
4. **미개인화/스텁 감지**: 템플릿 플레이스홀더 잔존 여부(`unpersonalizedFiles`), 빈/주석 전용 YAML(`emptyYamlPrereqs`), Windows 심볼릭 링크 스텁(`checkSkillEntrypoints`), CV `## Experience` 헤딩 구조(`checkCvShape`), 코드 루트 추적 `.bak` 파일(`checkTrackedBakFiles`).

---

## 4. 테스트 인프라와 LLM 평가 (`test-all.mjs`, `tests/`, `evals/`)

### 4.1 테스트 러너 아키텍처 (`test-all.mjs` + `tests/*.test.mjs`)

- **규모**: 레거시 인라인 섹션 76개(`test-all.mjs`, ~20,274줄) + `tests/` 하위 **자동 발견 `*.test.mjs` 약 1,430개**.
- **머지 충돌 교훈 (핵심 패턴)**: 과거 인라인 섹션 번호(`60a` 등)에 새 테스트를 추가할 때 동시 PR 6개가 매번 리베이스 충돌을 일으켰다. 이후 **`tests/**/*.test.mjs` 무등록 자동 발견(lexicographic sort)**으로 전환해 파일 단위 병렬 머지가 가능해졌다.
- **이중 테스트 포맷 안전 통합 (`discoveredSuiteKind`)**:
  - `tests/`에는 구형 `pass/fail` 헬퍼 스타일과 표준 `node:test` 스타일이 공존한다.
  - **치명적 함정 해결**: `node:test` 파일을 `import()`하면 테스트가 비동기 등록되는데 `finish()`의 `process.exit()`가 실행되기 전에 프로세스를 죽여 **실패한 테스트도 `0 failed`로 통과하는 침묵 버그**가 있었다.
  - 해결: 소스(주석 제거 후 `stripCommentLines`)를 분류해 `'node-test'`는 반드시 **자식 프로세스(`node --test`)**로 실행해 실제 exit code를 회수하고, `'calls-exit'`/`'calls-finish'`가 포함된 스위트는 즉시 거부한다.
- **병렬 실행·샤딩·도구 요구 선언**:
  - `--jobs N`: CPU 수만큼 병렬 실행(인라인 섹션도 `--inline-child`로 별도 슬롯 동시 실행). 동일 머신 동시 전체 실행 충돌을 막는 `lib/test-queue.mjs` 큐 락.
  - `--shard i/n` (`tests/shard.mjs`): 연속 블록이 아닌 **인터리빙(`at % count === index - 1`)** 분배로 유사한 느린 스위트(예: `updater-*`)가 한 샤드에 몰리는 현상을 방지. 인라인 섹션은 shard 1만 실행.
  - `--needs browser,latex` (`tests/required-tools.mjs`): 로컬에 Chromium/LaTeX가 없어 skip되던 테스트가 CI에서도 영원히 skip되는 사각지대를 막기 위해, 스위트가 `toolRequired('browser')`를 선언하면 전용 Docker CI 잡(`tool-suites`)이 `CAREER_OPS_REQUIRE_BROWSER=1`을 켜서 **skip을 실패로 전환**한다.
  - Windows 대응: `rmSync`에 기본 `maxRetries: 10, retryDelay: 100`(백신/인덱서 `EPERM` 회피), `normalizeEol`로 CRLF 정규화, `test.yml`에서 `core.autocrlf false` 및 `RUNNER_TEMP`를 D: NVMe로 이동.

### 4.2 CI 파이프라인 설계 (`.github/workflows/test.yml`)

1. **보안 강화된 docs-only 분류(`changes` 잡)**: PR이 `docs-only-change.mjs`를 변조해 자기 테스트를 우회하지 못하도록 **base 브랜치의 스크립트**를 별도 `base/` 경로에 체크아웃해 PR diff를 분류한다.
2. **이중 Node 버전 검증**: `package.json`의 최소 지원 버전(`22.13`)으로 `npm run lint`(`scripts/check-syntax.mjs`)를 먼저 돌려 구문 호환성을 보장하고, 본 테스트는 Node 24로 실행한다(`tests/node-floor.test.mjs`가 버전 드리프트 방지).
3. **계층화 게이트**:
   - PR마다: `suite-ubuntu` (2샤드 + Go dashboard 백그라운드 병렬 실행) + `cv-visual`(Docker Playwright 시각 회귀) + `tool-suites`(Docker Chromium+Tectonic) + `upgrade-gate`(실제 구 릴리스 태그 → 현재 커밋 업그레이드/롤백 회귀 + 의도적 실패 canary 테스트) + `dependency-audit`.
   - Merge Queue 진입 시: `suite-macos`(2샤드) + `suite-windows`(3샤드) 추가 실행.

### 4.3 문서·라우터 계약 테스트 (스킬 품질의 핵심 무기)

코드뿐 아니라 **마크다운 프롬프트와 패키징 메타데이터 전체를 단위 테스트로 잠근다**:
- `tests/skill-router-modes.test.mjs`: `AGENTS.md`의 Skill Modes 표 ↔ `SKILL.md`의 `argument-hint`, 라우팅 표, 디스커버리 메뉴, 컨텍스트 로딩 목록(3분류), 서브에이전트 위임 금지 목록 간 100% 정합성 검증.
- `tests/{claude,cursor,openai,antigravity}-directory-plugin.test.mjs`: 디렉터리 제출 규정(파일 수/크기/PNG 규격/대비/`RUNTIME_FETCH_EXEC` 부재/`release-please` 버전 마커/원본 `SKILL.md` 비분기 영역 바이트 일치).
- `tests/contributing-owner-paths.test.mjs`: `CONTRIBUTING.md`와 `.github/CODEOWNERS` 동기화.

### 4.4 LLM 골든셋 평가 (`eval-golden.mjs`, `evals/`)

프롬프트/모델 라우팅(예: Haiku vs Sonnet vs Opus)을 감이 아닌 수치로 검증하는 2단계 하네스다.

- **구조**:
  - `evals/golden/*.json`: 개인정보 없는 합성 JD(v1 10개 + v2 5개, 6개 아키타입 및 모호한 하이브리드 경계 사례 위주). v2 케이스는 `evals/profiles/`의 고정 합성 CV/프로필 + 객관적 단언(`expect`: `score_min/max`, `legitimacy`, `work_auth`, `injection_flagged`)을 포함한다.
  - `evals/fixtures/<case>__<model>.txt`: 녹화된 모델 출력(`---SCORE_SUMMARY---` 계약 재사용).
  - `eval-golden.mjs`: `--replay` 모드(오프라인, $0, 결정적)와 `--live` 모드. **게이트 기준**: 아키타입 일치율 ≥ `MIN_ARCHETYPE_AGREEMENT`(0.8) AND `expect` 실패 0건(프롬프트 인젝션 미탐지 시 무조건 실패) AND 전 케이스 채점(`--allow-missing` 없을 시). 점수는 `±0.5`(`SCORE_TOLERANCE`) 보조 지표.
- **실전 헤드리스 녹화 및 샌드박스 프로브 (`evals/record-claude.mjs`, `evals/confine-input-hook.mjs`)**:
  - 각 실행마다 `evals/`를 **제외한** 시스템 레이어 복사본 + 합성 프로필로 격리 샌드박스를 생성한다(모델이 정답 라벨을 읽는 것 원천 차단).
  - 프롬프트 인젝션 케이스를 실제로 실행하므로 `ALLOWED_BASH` 화이트리스트와 `PreToolUse` 훅(`confine-input-hook.mjs`)을 걸어 `company-history.mjs --input <file>`이 샌드박스 밖 파일을 읽지 못하게 `realpathSync` + 평문 토큰 정규식(`PLAIN`, Windows 백슬래시 차단)으로 fail-closed 차단한다.
  - **`--probe-sandbox` 자가 검증**: 라이브 녹화 전 매번 약 $0.10을 써서 모델에게 의도적으로 탈출(샌드박스 밖 읽기/쓰기, 스크립트 덮어쓰기, `.env` 심기)을 시도하게 하고, 실제 디스크·트랜스크립트에서 모든 탈출이 거부되고 정상 쓰기 1건만 성공했는지 확인한 뒤에야 본 평가를 진행한다.
  - `results/claude-runs.jsonl`에 비용·턴·스키마 준수·반복 편차를 기록하고 `--summarize`로 모델별 비교표를 생성한다.

---

## 5. 다국어·로컬 시장 모드 (`modes/<lang>/`, `i18n-drift.mjs`)

### 5.1 핵심 설계: 출력 언어와 시장 규칙의 직교 분리

`career-ops`는 23개 지역/언어 디렉터리(`ar, at, da, de, es, fr, hi, id, in, it, ja, ko, nb, nl, pl, pt, ru, sg, tr, ua, vi, zh, zh-TW`)를 운영하면서 두 축을 엄격히 분리한다(`modes/_markets.md`, `SKILL.md`):

1. **`language.output`** (ISO 코드, 기본 `en`): 사람에게 보여줄 산문(prose)의 언어.
2. **`language.modes_dir`** (문자열 또는 리스트, 예: `[modes/de, modes/zh]`): 현지 채용 시장의 법률·보상·계약 어휘와 평가 규칙(예: 한국 `정규직/퇴직금/연봉`, 독일 `13. Monatsgehalt/Probezeit/AGG`, 프랑스 `CDI/SYNTEC/RTT`).
   - **언어 ≠ 시장 원칙**: 프랑스어 캐나다 퀘벡 공고에 프랑스 `modes/fr` 규칙(CDI/RTT)을 적용하면 오판이 난다. 따라서 다중 시장 리스트 사용 시 JD의 언어가 아니라 **관할권·통화·복리후생 어휘 신호**로 적용 시장을 판단하며, 첫 번째 항목이 주 평가 모드(`oferta.md` 등)를 공급하고 선언된 모든 시장의 `_shared.md`를 함께 로드한다.
3. **번역 미러 vs 영어 시장 레이어 (`lib/mode-sets.mjs`)**:
   - `modes/at/`, `modes/in/`, `modes/sg/`는 번역본이 아니라 영어 기반 시장 오버레이(`MARKET_MODE_SETS`)다. 이를 일반 번역(`isLanguageModeSet`)과 구분하지 않으면 드리프트 체커가 30%대 오탐을 내고 보안 마커 검사가 누락된다. `tests/mode-sets.test.mjs`가 각 README 제목과 이 목록의 일치를 검증한다.
4. **오버레이 우선순위 불변식 (`modes/ko/gonggo.md`, `modes/de/README.md`)**:
   - 항상 영어 원본(`modes/*.md`)을 먼저 읽고 지역 파일을 덧씌우며, **절차·게이트·리포트 구조 충돌 시 영어 원본이 승리**한다. 번역자가 누락한 안전 게이트(Dealbreaker, Liveness, Untrusted Content)가 사라지지 않도록 하는 핵심 안전장치다.
   - 툴링 비중이 큰 모드(`scan`, `pdf`, `tracker`, `batch` 등)는 의도적으로 번역하지 않고, 기술 용어(`cv.md`, `pipeline`, 상태값 `Evaluated`/`Applied`)도 영어로 고정한다.

### 5.2 다국어 품질 유지 메커니즘 3종

1. **구조 파리티 하드 게이트 (`tests/evaluation-mode-parity.test.mjs`, `evaluation-mode-parity-helpers.mjs`)**:
   - 로컬 파일명(`gonggo.md`, `angebot.md`, `offre.md`, `fursah.md` 등)에 의존하지 않고 본문 `## A)` 헤딩으로 평가 모드를 자동 발견한다.
   - 펜스드 리포트 템플릿 내부의 필수 블록 순서(`A)`~`H)`, `Risk Summary`, `## Machine Summary` 최하단), 정확한 영어 헤더 키(`**URL:**`, `**Date:**`, `**PDF:**` 등 파서 의존 키), `Dealbreaker gate`, `node evidence-freshness.mjs`, `## Keyword Coverage` 실행 단계를 검증한다.
   - `FROZEN_EVALUATION_MODES` 예외 목록은 수정이 완료됐는데 목록에서 안 빼면 오히려 테스트가 실패하도록(ratchet 패턴) 설계되어 있다(현재 비어 있음).
2. **오프라인 LCS 구조 드리프트 측정 (`i18n-drift.mjs`, `tests/i18n-drift.test.mjs`)**:
   - 번역된 텍스트 문자열을 비교하는 대신 마크다운 ATX/Setext 헤딩 **레벨 시퀀스**를 추출(코드 펜스·HTML 주석·인라인 코드 제외)해 **접두/접미 이중 LCS DP**로 최적 정렬을 계산한다.
   - 모호한 동레벨 누락은 추측하지 않고 후보 목록(`candidates`)으로 보고하며, 각 `modes/<lang>/README.md`의 매핑 표를 따라(중간 번역 체인 및 순환·루트 탈출 차단) 루트 영어 원본과 비교한다. 기본은 advisory(exit 0), CI 게이트용 `--fail-under N`(내림 정수 백분율) 지원.
3. **자동 재동기화 에이전트 (`.github/agents/i18n-sync.agent.md`)**:
   - 1 PR = 1 파일 원칙, `good first issue`/`help wanted` 이슈는 사람 기여자를 위해 양보, 영어 원본 수정 금지, `node test-all.mjs --quick` 통과 필수.

---

## 6. CHANGELOG 및 릴리스 자동화 규약

- **도구**: Google `release-please` + Conventional Commits(`feat(scope): ...`, `fix(scope): ...`). `CHANGELOG.md`는 `### Features` / `### Bug Fixes` 섹션으로 자동 생성되며 PR/이슈 링크와 커밋 해시가 자동 부여된다.
- **버전 동기화 SSOT (`release-please-config.json`, `.release-please-manifest.json`)**:
  - 루트 패키지(`career-ops`, `release-type: "simple"`, `web` 제외)와 `web`(`career-ops-web`, `component: "web"`) 2개 컴포넌트를 독립 버저닝한다.
  - 루트 릴리스 한 번에 **23개 파일**의 버전을 `extra-files`로 일괄 갱신한다:
    - JSON path 갱신: `package.json`, `scaffolder/package.json`, `.claude-plugin/{plugin,marketplace}.json`(2개 경로), `.github/plugin/plugin.json`, `.codex-plugin/plugin.json`, `gemini-extension.json`, 4개 `*-directory`의 `plugin.json`.
    - Generic 마커(`<!-- x-release-please-version -->` 또는 `# x-release-please-version`) 갱신: `VERSION`, `gemini-extension/CONTEXT.md`, `.agents/skills/career-ops/SKILL.md`, 4개 `*-directory`의 `SKILL.md` 및 `README.md`.
  - CI 테스트(`claude-directory-plugin.test.mjs` 등)가 `package.json` 버전을 포함한 모든 줄에 `x-release-please-version` 마커가 있는지, 그리고 `release-please-config.json`에 등록되어 있는지 검증해 릴리스 PR에서 버전 누락을 즉시 차단한다.
- **릴리스 워크플로 보안 (`.github/workflows/release.yml`)**:
  1. `skip-github-release: true`: `release-please`는 전용 GitHub App 토큰으로 **Release PR 생성·갱신만** 수행한다. 실제 태그·GitHub Release 발행은 메인테이너가 수동 수행(사람의 토큰으로 발행해야 `release: [published]` 이벤트가 후속 잡을 트리거).
  2. **npm OIDC Trusted Publishing**: `career-ops-v*` 릴리스 시 태그와 `scaffolder/package.json` 버전 일치 검증 후 npm 토큰 없이 `id-token: write` + 고정 npm 버전(`npm@12.2.2`, `@latest` 금지)으로 `npm publish --provenance` 실행.
  3. **`keep-latest` 보정 잡**: `web-v*` 릴리스가 GitHub `Latest` 배지를 덮어쓰면 스캐폴더와 업데이터가 깨지므로, `web-v*` 발행 시 `.release-please-manifest.json`의 루트 버전을 읽어 `gh release edit career-ops-v<ver> --latest`로 즉시 복원한다.

---

## 7. 이력서/포트폴리오 스킬 설계를 위한 재사용 패턴 및 함정 체크리스트

### 바로 채택할 핵심 패턴
1. **`.agents/skills/<name>/SKILL.md` SSOT + 하네스별 상대 심볼릭 링크 + Windows 스텁 실체화**: 이력서 스킬과 포트폴리오 스킬을 각각 `.agents/skills/resume/SKILL.md`, `.agents/skills/portfolio/SKILL.md`에 두고 `.claude`, `.codex`, `.cursor`, `.opencode`, `.antigravitycli`, `.qwen`, `.kimi`에 심볼릭 링크를 건다. `scaffolder/bin/skill-entrypoints.mjs` 패턴으로 Windows 체크아웃 스텁을 자동 복구한다.
2. **System Layer(`PROJECT_ROOT`) vs User Layer(`DATA_ROOT`) 엄격 분리**: 플러그인 캐시 설치 시 사용자 이력서·포트폴리오 원본이 업데이트로 날아가지 않도록 처음부터 `path-resolver`와 `UNSAFE_DATA_ROOT` 가드를 둔다.
3. **공식 마켓플레이스용 Thin Directory 분리**: Claude/Cursor/OpenAI/Antigravity 디렉터리 제출을 목표로 한다면 처음부터 `*-directory/` 구조와 `RUNTIME_FETCH_EXEC` 회귀 테스트, `release-please` `extra-files` 자동 범프를 함께 세팅한다.
4. **대화형 온보딩 + 주석 보존형 설정 패치 + 읽기 전용 `doctor --json`**: 초기 설치 시 사용자 파일(`resume.md`, `portfolio.yml` 등)을 미리 복사하지 말고, 부재를 온보딩 트리거로 삼는다. `doctor.mjs`의 동적 npm 임포트 패턴을 쓰면 의존성 미설치 상태에서도 친절한 복구 안내가 가능하다.
5. **무등록 자동 발견 테스트(`tests/**/*.test.mjs`) + 프롬프트/라우터 계약 테스트**: `SKILL.md` 라우팅 표, 모드 파일, 매니페스트 버전, 출력 스키마를 코드 테스트와 동등하게 CI에서 검증한다.
6. **오프라인 `$0` 리플레이 골든셋 평가**: 이력서 테일러링/포트폴리오 큐레이션의 팩트 보존·구조 준수·프롬프트 인젝션 방어를 합성 픽스처와 `eval-golden.mjs` 패턴으로 모델 업그레이드마다 회귀 검증한다.
7. **언어(`output`) vs 시장/양식(`modes_dir`) 직교 분리 + 영어 캐논 오버레이**: 한국어 이력서(경력기술서·연봉·병역/학력 관례)와 영문 레주메(1-page ATS·STAR)는 언어뿐만 아니라 시장 규약이 다르므로 `language.output`과 `modes_dir`를 분리하고 핵심 규칙(팩트 검증 등)은 캐논이 항상 우선하도록 설계한다.

### 반드시 피해야 할 함정 (career-ops가 실전에서 겪은 문제)
- **디렉터리 스킬 본문/README에 `npx`/`curl | sh` 기재**: 설명문이라도 `RUNTIME_FETCH_EXEC`로 심사 거절된다. Thin plugin에서는 공식 설치 문서 URL만 안내한다.
- **`node:test` 스위트를 커스텀 러너에서 직접 `import()`**: 비동기 테스트가 실행되기 전 러너가 `process.exit(0)`해 실패가 침묵한다. 반드시 자식 프로세스(`node --test`)로 실행한다.
- **단일 테스트 파일에 번호 매긴 섹션 누적 / 단일 레지스트리 JSON 배열**: PR 머지 충돌의 온상이다. 테스트도 레지스트리도 **1 항목 = 1 파일**로 설계한다.
- **`GEMINI.md`와 `AGENTS.md` 동시 본문 작성**: Antigravity가 둘 다 로드해 컨텍스트가 2배 소모된다.
- **Claude Code 플러그인 `SessionStart` 훅에서 Playwright 다운로드나 non-zero exit**: 세션 시작이 수 분 막히거나 세션 자체가 깨진다. `--ignore-scripts` + 디렉터리 락 + 항상 `exit 0` + 무변경 시 무출력(stdout 오염 방지)을 지킨다.
- **위치 필터에 `"Remote"` 허용 / `npm.cmd` 직접 `execFileSync` / 모노레포 `Latest` 태그 혼선**: 각각 전 세계 매칭 버그, Windows `EINVAL` 실패, 업데이터 중단을 유발하므로 `onboard-write.mjs`, `npm-command.mjs`, `release-tag.mjs` + `keep-latest` 가드를 그대로 차용하는 것이 안전하다.
